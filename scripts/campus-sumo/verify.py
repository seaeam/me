"""Run from run.mjs. All geometry and demand come from its campus.json export."""

import json
import math
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

from measure import compare, measure
from reservations import run_with_reservations

directory = Path(sys.argv[1])
model = json.loads((directory / 'campus.json').read_text())
site, demand = model['site'], model['demand']
nodes = site['nodes']
arms = {
    'north': ['north', 'schoolCrossing', 'junction'],
    'south': ['south', 'towerCrossing', 'junction'],
    'west': ['west', 'junction'],
}


def write(name, root):
    ET.indent(root)
    ET.ElementTree(root).write(directory / name, encoding='utf-8')


def add(parent, tag, **values):
    return ET.SubElement(parent, tag, {k: str(v) for k, v in values.items()})


def execute(args):
    result = subprocess.run(args, cwd=directory, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(result.stderr)
    return result.stderr


def road(a, b):
    return a + '-' + b


def build_network():
    junctions, edges, links = (
        ET.Element(k) for k in ('nodes', 'edges', 'connections')
    )
    approach = site['door']['approach']
    points = {**nodes, 'forecourt': approach[0], 'door': approach[-1]}
    for name, (x, y) in points.items():
        if name != 'bend':
            add(junctions, 'node', id=name, x=x, y=-y)
    for arm in arms.values():
        for start, end in zip(arm, arm[1:]):
            for a, b in [(start, end), (end, start)]:
                shape = [nodes[a], nodes[b]]
                if {a, b} == {'schoolCrossing', 'junction'}:
                    shape.insert(1, nodes['bend'])
                add(
                    edges,
                    'edge',
                    id=road(a, b),
                    **{'from': a},
                    to=b,
                    numLanes=1,
                    speed=5.5,
                    width=site['laneSpacing'],
                    priority=1 if 'west' in (a, b) else 2,
                    sidewalkWidth=1.5,
                    shape=' '.join(f'{x},{-y}' for x, y in shape),
                )
    for name, neighbor in [('school', 'north'), ('tower', 'junction')]:
        crossing = name + 'Crossing'
        add(
            edges,
            'edge',
            id=name + 'Walk',
            **{'from': crossing},
            to=name + 'Foot',
            allow='pedestrian',
            width=site['footWidth'],
            speed=1.52,
        )
        add(
            links,
            'crossing',
            node=crossing,
            priority='true',
            edges=' '.join(
                [road(neighbor, crossing), road(crossing, neighbor)]
            ),
        )
    # This building visit has its own mapped approach. Its visitors use the
    # forecourt; a visit to the building does not itself count as a crossing.
    add(
        edges,
        'edge',
        id='entrance',
        **{'from': 'forecourt'},
        to='door',
        allow='pedestrian',
        speed=1.52,
        width=site['footWidth'],
        shape=' '.join(f'{x},{-y}' for x, y in approach),
    )
    write('nodes.xml', junctions)
    write('connections.xml', links)

    def convert(name):
        write(name + '.edges.xml', edges)
        execute(
            [
                'netconvert',
                '-n',
                'nodes.xml',
                '-e',
                name + '.edges.xml',
                '-x',
                'connections.xml',
                '-o',
                name + '.net.xml',
                '--offset.disable-normalization',
                '--no-turnarounds',
            ]
        )

    convert('default')
    net = ET.parse(directory / 'default.net.xml')
    cx, cy = nodes['junction']
    for edge in edges.findall("edge[@to='junction']"):
        lane = net.find(f".//lane[@id='{edge.get('id')}_1']")
        (ax, ay), (bx, by) = [
            tuple(map(float, p.split(',')))
            for p in lane.get('shape').split()[-2:]
        ]
        dx, dy = bx - ax, by - ay
        remaining = ((cx - bx) * dx + (-cy - by) * dy) / math.hypot(dx, dy)
        # The campus controller holds the front bumper 15 m before a
        # conflicting movement. SUMO measures the offset from its lane end.
        add(edge, 'stopOffset', value=max(0.0, site['stopLine'] - remaining))
    convert('campus')


def length(lane):
    return float(lane.get('length'))


def project_to_lane(lane, pose):
    shape = [tuple(map(float, p.split(','))) for p in lane.get('shape').split()]
    at, best, along = 0.0, math.inf, 0.0
    for (x, y), (xx, yy) in zip(shape, shape[1:]):
        dx, dy = xx - x, yy - y
        dist = math.hypot(dx, dy)
        t = min(
            1, max(0, ((pose['x'] - x) * dx + (-pose['y'] - y) * dy) / dist**2)
        )
        gap = math.hypot(x + t * dx - pose['x'], y + t * dy + pose['y'])
        if gap < best:
            best, along = gap, at + t * dist
        at += dist
    return best, along * length(lane) / at


def berths(lanes):
    stops = ET.Element('additional')
    station_edges = [
        road('towerCrossing', 'south'),
        road('south', 'towerCrossing'),
    ]
    half = site['sizes']['shuttle'][0]
    for edge, stop in zip(station_edges, site['stations']):
        lane = lanes[edge + '_1']
        gap, along = project_to_lane(lane, stop['pose'])
        if gap > 1.5:
            raise ValueError('Modelled stop no longer matches the SUMO lane')
        add(
            stops,
            'busStop',
            id='stop32-' + edge,
            name=stop['name'],
            lane=lane.get('id'),
            startPos=along - half,
            endPos=along + half,
        )
    parking = {}
    for trip in demand['vehicles']:
        for stop in trip.get('parking', []):
            gap, along, edge = min(
                (*project_to_lane(lanes[edge + '_1'], stop), edge)
                for edge in route_edges(trip)
            )
            if gap > 7:
                raise ValueError('Parking bay is too far from its mapped lane')
            key = (edge, stop['slot'])
            if key not in parking:
                bay = 'bay-' + str(len(parking) + 1)
                area = add(
                    stops,
                    'parkingArea',
                    id=bay,
                    name=stop['name'],
                    lane=edge + '_1',
                    startPos=max(0, along - 2.2),
                    endPos=min(length(lanes[edge + '_1']), along + 2.2),
                    roadsideCapacity=0,
                )
                add(
                    area,
                    'space',
                    x=stop['x'],
                    y=-stop['y'],
                    angle=(90 + math.degrees(stop['h'])) % 360,
                    length=2 * site['sizes']['car'][0],
                    width=2 * site['sizes']['car'][1],
                )
                parking[key] = bay
            stop['bay'] = parking[key]
    write('stops.xml', stops)
    return station_edges


def route_edges(trip):
    first, last = arms[trip['from']], arms[trip['to']]
    path = first + list(reversed(last[:-1]))
    return [road(a, b) for a, b in zip(path, path[1:])]


def routes(lanes, station_edges, people, observed, park=True):
    routes = ET.Element('routes')
    events = []
    classes = {
        'shuttle': 'bus',
        'van': 'delivery',
        'car': 'passenger',
        'cycle': 'bicycle',
        'student': 'pedestrian',
    }
    for kind, (half, width) in site['sizes'].items():
        add(
            routes,
            'vType',
            id=kind,
            vClass=classes[kind],
            length=2 * half,
            width=2 * width,
            accel=1.6,
            decel=2.5,
            minGap=site['standstillGap'],
            tau=1,
            sigma=0,
            speedFactor=1,
        )
    for i, trip in enumerate(demand['vehicles']):
        edges = route_edges(trip)
        v = add(
            routes,
            'vehicle',
            id=trip['actor'] + '.' + str(i),
            type=trip['kind'],
            depart=f'{trip["depart"]:.2f}',
            departSpeed=f'{trip["speed"]:.3f}' if observed else 'desired',
            speedFactor=trip['cruise'] / 5.5,
        )
        add(v, 'route', edges=' '.join(edges))
        if trip.get('station') == 32:
            for edge in set(station_edges) & set(edges):
                add(v, 'stop', busStop='stop32-' + edge, duration=site['dwell'])
        if park:
            for stop in trip.get('parking', []):
                add(
                    v,
                    'stop',
                    parkingArea=stop['bay'],
                    duration=stop['duration'],
                )
        events.append(v)
    if people:
        for i, p in enumerate(demand['walks']):
            where, forward = p['site'], p['forward']
            if where == 'door':
                edges = ['entrance']
                walk_length = length(lanes['entrance_0'])
                start, end = (
                    (0.1, walk_length - 0.1)
                    if forward
                    else (walk_length - 0.1, 0.1)
                )
                # Timestamp is the threshold passage at the middle of the ramp.
                approach = site['door']['approach']
                threshold = math.dist(approach[-2], approach[-1]) / 2
                lead = (
                    walk_length - threshold if forward else threshold
                ) / 1.52
            else:
                name = 'school' if where == 'schoolCrossing' else 'tower'
                west = road('north' if name == 'school' else 'junction', where)
                foot = name + 'Walk'
                kerb = length(lanes[west + '_0']) - 0.6
                edges, start, end = (
                    ([west, foot], kerb, 3.0)
                    if forward
                    else ([foot, west], 3.0, kerb)
                )
                lead = 3.0
            person = add(
                routes,
                'person',
                id=p['actor'] + '.' + str(i),
                type='student',
                depart=f'{max(0, p["time"] - lead):.2f}',
                departPos=f'{start:.3f}',
            )
            add(
                person,
                'walk',
                edges=' '.join(edges),
                arrivalPos=f'{end:.3f}',
                speed=1.52,
            )
            events.append(person)
    for event in sorted(events, key=lambda e: float(e.get('depart'))):
        routes.remove(event)
        routes.append(event)
    name = ('measured' if observed else 'cruise') + (
        '.people' if people else '.control'
    )
    if not park:
        name += '-through'
    write(name + '.rou.xml', routes)
    return name


def simulate(network, route):
    prefix = network + '.' + route
    # A heavily shared parking space continues serving trips after the demand
    # window closes. Keep the original 400 s checkpoint and allow the queue to
    # drain, with a finite limit so a gridlock remains observable.
    parking_time = sum(
        s['duration'] + 15
        for v in demand['vehicles']
        for s in v.get('parking', [])
    )
    horizon = max(400, demand['duration'] + parking_time + 120)
    args = [
        'sumo',
        '-n',
        ('campus' if network == 'reserved' else network) + '.net.xml',
        '-r',
        route + '.rou.xml',
        '-a',
        'stops.xml',
        '--seed',
        str(model['seed']),
        '--end',
        str(horizon),
        '--step-length',
        '0.2',
        '--no-step-log',
        '--duration-log.disable',
        '--time-to-teleport',
        '-1',
        '--pedestrian.striping.jamtime',
        str(horizon + 1),
        '--collision.check-junctions',
        '--collision.action',
        'warn',
        '--intermodal-collision.action',
        'warn',
        '--collision-output',
        prefix + '.collisions.xml',
        '--fcd-output',
        prefix + '.fcd.xml',
        '--fcd-output.max-leader-distance',
        '30',
        '--stop-output',
        prefix + '.stops.xml',
        '--statistic-output',
        prefix + '.stats.xml',
        '--tripinfo-output',
        prefix + '.trips.xml',
    ]
    if network == 'reserved':
        run_with_reservations(args, directory, prefix, model, lanes, horizon)
    else:
        (directory / (prefix + '.log')).write_text(execute(args))


if __name__ == '__main__':
    build_network()
    net = ET.parse(directory / 'campus.net.xml')
    lanes = {lane.get('id'): lane for lane in net.findall('.//lane')}
    station_edges = berths(lanes)
    results = {}
    failures = []
    expected_stops = sum(v.get('station') == 32 for v in demand['vehicles'])
    parking_stops = sum(len(v.get('parking', [])) for v in demand['vehicles'])
    for observed in (True, False):
        controls = {}
        for people in (False, True):
            route = routes(lanes, station_edges, people, observed)
            for network in ('default', 'campus', 'reserved'):
                simulate(network, route)
                prefix = network + '.' + route
                output = measure(directory, prefix, lanes, demand)
                report = output[0]
                results[prefix] = report
                if people:
                    compare(controls[network], output)
                else:
                    controls[network] = output
                if (
                    report['vehiclesArrived'] != len(demand['vehicles'])
                    or report['peopleArrived']
                    != (len(demand['walks']) if people else 0)
                    or report['crossingsTraversed']
                    != report['expectedCrossings']
                    or report['berthStops'] != expected_stops
                    or report['parkingStops'] != parking_stops
                    or report['unfinished']
                    or report['teleports']
                    or report['pedestriansJammed']
                    or (
                        network == 'reserved'
                        and (report['collisionCount'] or report['collisions'])
                    )
                ):
                    failures.append(prefix)
    # Preserve the drive-through stress case so the effect of the imported
    # parking visits can be separated from the junction waiting position.
    if model['seed'] == 2:
        route = routes(lanes, station_edges, True, False, park=False)
        for network in ('default', 'campus'):
            simulate(network, route)
            prefix = network + '.' + route
            results[prefix] = measure(directory, prefix, lanes, demand)[0]
    primary = results['reserved.measured.people']
    requested = {}
    for vehicle in demand['vehicles']:
        for stop in vehicle.get('parking', []):
            bay = requested.setdefault(
                stop['bay'],
                {'name': stop['name'], 'visits': 0, 'dwellSeconds': 0},
            )
            bay['visits'] += 1
            bay['dwellSeconds'] += stop['duration']
    for bay in requested.values():
        bay['loadRatio'] = round(bay['dwellSeconds'] / demand['duration'], 3)
    primary['parkingDemand'] = requested
    if primary['vehiclesOutstandingAt400s'] and any(
        b['loadRatio'] > 1 for b in requested.values()
    ):
        failures.append(
            'parking demand exceeds physical capacity and queue persists at 400 s'
        )
    if (
        not primary['berthStops']
        or not primary['busFollowPairs']
        or not primary['pedestrianYields']
    ):
        failures.append('missing observed bus interaction')
    (directory / 'report.json').write_text(
        json.dumps(results, ensure_ascii=False, indent=2)
    )
    print(
        'Seed',
        model['seed'],
        ':',
        primary['vehiclesArrived'],
        'vehicle trips,',
        primary['peopleArrived'],
        'walks,',
        len(primary['busFollowPairs']),
        'bus/leader pairs;',
        'results:',
        directory / 'report.json',
        flush=True,
    )
    if failures:
        raise SystemExit('Verification failed: ' + ', '.join(failures))
