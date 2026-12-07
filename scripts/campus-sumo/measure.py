"""Measure SUMO outputs, including movements that actually occupied a crossing."""

from collections import Counter
from xml.etree import ElementTree as ET


def measure(directory, prefix, lanes, demand):
    def xml(name):
        return ET.parse(directory / (prefix + '.' + name + '.xml'))

    stops = xml('stops').findall('stopinfo')
    dwell = {
        s.get('id'): (float(s.get('started')), float(s.get('ended')))
        for s in stops
    }
    events = xml('collisions').findall('collision')
    stats = xml('stats')
    trips = xml('trips')
    vehicles, people = trips.findall('tripinfo'), trips.findall('personinfo')
    # TraCI creates a per-vehicle SUMO type when a speed cap is applied.
    # Actor kinds in the demand remain stable across all three policies.
    kinds = {
        v['actor'] + '.' + str(i): v['kind']
        for i, v in enumerate(demand['vehicles'])
    }
    buses = [t for t in vehicles if kinds[t.get('id')] == 'shuttle']
    following, at_station, yields = Counter(), Counter(), Counter()
    traversed, approached, passages = set(), {}, {}
    site_edges = {
        ':schoolCrossing_c0': 'schoolCrossing',
        ':towerCrossing_c0': 'towerCrossing',
    }
    queues = Counter()
    previous = {}
    max_queue, longest_stop, min_follow_gap = 0, 0, None

    for _, frame in ET.iterparse(
        directory / (prefix + '.fcd.xml'), events=('end',)
    ):
        if frame.tag != 'timestep':
            continue
        t = float(frame.get('time'))
        present = {v.get('id'): v for v in frame.findall('vehicle')}
        occupied = set()
        for person in frame.findall('person'):
            site = site_edges.get(person.get('edge'))
            if site:
                occupied.add(site)
                traversed.add(person.get('id'))
        stopped = 0
        streaks = {}
        for actor, v in present.items():
            lane, speed = v.get('lane'), float(v.get('speed'))
            leader = v.get('leaderID')
            gap = float(v.get('leaderGap', '-1'))
            bus = kinds[actor] == 'shuttle'
            start, end = dwell.get(actor, (-2, -1))
            if start <= t <= end:
                queues[actor] = 0
                continue
            if speed < 0.1:
                queues[actor] += 1
                stopped += 1
                longest_stop = max(longest_stop, queues[actor])
            else:
                queues[actor] = 0
            if bus and leader in present and 0 < gap <= 10 and speed < 4:
                ahead = present[leader]
                if (
                    ahead.get('lane') == lane
                    and float(ahead.get('speed')) <= speed + 0.5
                ):
                    pair = actor + ' -> ' + leader
                    streaks[pair] = previous.get(pair, 0) + 1
                    following[pair] = max(following[pair], streaks[pair])
                    min_follow_gap = (
                        gap
                        if min_follow_gap is None
                        else min(min_follow_gap, gap)
                    )
                    start, end = dwell.get(leader, (-2, -1))
                    if start <= t <= end:
                        at_station[pair] += 1
            for site in site_edges.values():
                key = (actor, site)
                if (
                    lane.endswith('-' + site + '_1')
                    and length_left(lanes[lane], v) <= 12
                ):
                    approached.setdefault(key, t)
                    if (
                        site in occupied
                        and speed < 1
                        and (leader not in present or gap > 15)
                    ):
                        yields[key] += 1
                if (
                    key in approached
                    and key not in passages
                    and lane.startswith(':' + site + '_')
                ):
                    passages[key] = t - approached[key]
        previous = streaks
        max_queue = max(max_queue, stopped)
        frame.clear()

    arrivals = [float(v.get('arrival')) for v in vehicles]
    departures = [
        float(v.get('depart')) - float(v.get('departDelay')) for v in vehicles
    ]
    hospital = [s for s in stops if s.get('parkingArea')]
    expected_crossings = len(
        [p for p in demand['walks'] if p['site'] != 'door']
    )
    return (
        {
            'vehiclesArrived': len(vehicles),
            'lastVehicleArrivalSeconds': max(arrivals, default=0),
            'vehiclesOutstandingAt400s': sum(
                a <= 400 < b for a, b in zip(departures, arrivals)
            ),
            'maxDepartDelaySeconds': max(
                (float(v.get('departDelay')) for v in vehicles), default=0
            ),
            'parkingMaxBlockedSeconds': max(
                (float(s.get('blockedDuration')) for s in hospital), default=0
            ),
            'peopleArrived': len(people),
            'expectedCrossings': expected_crossings if people else 0,
            'crossingsTraversed': len(traversed),
            'berthStops': sum(bool(s.get('busStop')) for s in stops),
            'parkingStops': sum(bool(s.get('parkingArea')) for s in stops),
            'collisions': [e.attrib for e in events],
            'collisionCount': int(stats.find('safety').get('collisions')),
            'emergencyBraking': int(
                stats.find('safety').get('emergencyBraking')
            ),
            'emergencyStops': int(stats.find('safety').get('emergencyStops')),
            'teleports': int(stats.find('teleports').get('total'))
            + int(stats.find('personTeleports').get('total')),
            'unfinished': sum(
                int(stats.find('vehicles').get(k))
                for k in ['running', 'waiting']
            )
            + int(stats.find('persons').get('running')),
            'pedestriansJammed': int(stats.find('persons').get('jammed')),
            'maxSimultaneouslyStoppedVehicles': max_queue,
            'longestUnscheduledStopSeconds': round(0.2 * longest_stop, 1),
            'vehicleWaitSeconds': round(
                sum(float(t.get('waitingTime')) for t in vehicles), 1
            ),
            'busWaitSeconds': round(
                sum(float(t.get('waitingTime')) for t in buses), 1
            ),
            'personWaitSeconds': round(
                sum(float(t.get('waitingTime')) for t in people), 1
            ),
            'busFollowPairs': sorted(p for p, n in following.items() if n >= 5),
            'followingAtBerth': sorted(
                p for p, n in at_station.items() if n >= 5
            ),
            'minimumObservedBusFollowGapMetres': min_follow_gap,
        },
        passages,
        yields,
    )


def length_left(lane, vehicle):
    return float(lane.get('length')) - float(vehicle.get('pos'))


def compare(control, traffic):
    summary, passages, yields = traffic
    _, free_passages, _ = control
    # The same vehicle must have a clear leader gap, see someone on the
    # crossing and take measurably longer over the final 12 m than in control.
    summary['pedestrianYields'] = [
        {
            'vehicle': v,
            'site': c,
            'observedSeconds': round(0.2 * n, 1),
            'extraApproachSeconds': round(
                passages[v, c] - free_passages[v, c], 1
            ),
        }
        for (v, c), n in yields.items()
        if n >= 5
        and (v, c) in passages
        and (v, c) in free_passages
        and passages[v, c] - free_passages[v, c] >= 1
    ]
