"""Apply campus junction reservations to SUMO's otherwise independent drivers."""

import json
import math
import os
import sys
from pathlib import Path


def traci_module():
    try:
        import traci
    except ImportError:
        home = os.environ.get('SUMO_HOME')
        if not home:
            from sumo import SUMO_HOME

            home = SUMO_HOME
        sys.path.insert(0, str(Path(home) / 'tools'))
        import traci
    return traci


def run_with_reservations(args, directory, prefix, model, lanes, horizon):
    traci = traci_module()
    tc = traci.constants
    site = model['site']
    movements = model['demand']['vehicles']
    foes = model['demand']['conflicts']
    cx, y = site['nodes']['junction']
    centre = (cx, -y)
    approaches = {}
    exits = {}
    for name, lane in lanes.items():
        shape = [
            tuple(map(float, p.split(','))) for p in lane.get('shape').split()
        ]
        if name.endswith('-junction_1'):
            a, b = shape[-2:]
            dx, dy = b[0] - a[0], b[1] - a[1]
            to_centre = (
                (centre[0] - b[0]) * dx + (centre[1] - b[1]) * dy
            ) / math.hypot(dx, dy)
            approaches[name] = float(lane.get('length')) + to_centre
        elif name.startswith('junction-') and name.endswith('_1'):
            a, b = shape[:2]
            dx, dy = b[0] - a[0], b[1] - a[1]
            exits[name] = (
                (a[0] - centre[0]) * dx + (a[1] - centre[1]) * dy
            ) / math.hypot(dx, dy)
    owners = {}
    held = set()
    waiting = {}
    events = []
    step = 0.2
    workdir = os.getcwd()
    os.chdir(directory)
    try:
        traci.start(args + ['--error-log', prefix + '.log'], numRetries=3)
        try:
            max_speed = {
                kind: traci.vehicletype.getMaxSpeed(kind)
                for kind in site['sizes']
            }
            traci.junction.subscribeContext(
                'junction',
                tc.CMD_GET_VEHICLE_VARIABLE,
                60,
                [tc.VAR_LANE_ID, tc.VAR_LANEPOSITION, tc.VAR_SPEED],
            )
            while (
                traci.simulation.getMinExpectedNumber()
                and traci.simulation.getTime() < horizon
            ):
                traci.simulationStep()
                time = traci.simulation.getTime()
                nearby = (
                    traci.junction.getContextSubscriptionResults('junction')
                    or {}
                )
                for vehicle, index in list(owners.items()):
                    state = nearby.get(vehicle)
                    if not state:
                        events.append([time, 'release', vehicle])
                        del owners[vehicle]
                        continue
                    lane = state[tc.VAR_LANE_ID]
                    body = 2 * site['sizes'][movements[index]['kind']][0]
                    if (
                        lane in exits
                        and exits[lane] + state[tc.VAR_LANEPOSITION]
                        >= body + site['rearClearance']
                    ):
                        events.append([time, 'release', vehicle])
                        del owners[vehicle]
                candidates = []
                for vehicle, state in nearby.items():
                    lane = state[tc.VAR_LANE_ID]
                    if lane not in approaches or vehicle in owners:
                        continue
                    room = (
                        approaches[lane]
                        - state[tc.VAR_LANEPOSITION]
                        - site['stopLine']
                    )
                    speed = state[tc.VAR_SPEED]
                    if room <= 1:
                        waiting.setdefault(vehicle, time)
                    candidates.append(
                        (
                            waiting.get(
                                vehicle, time + max(0, room) / max(0.15, speed)
                            ),
                            room,
                            vehicle,
                            speed,
                        )
                    )
                capped = set()
                earlier = []
                for _, room, vehicle, speed in sorted(candidates):
                    index = int(vehicle.rsplit('.', 1)[1])
                    blocked = any(
                        j in foes[index] for j in [*owners.values(), *earlier]
                    )
                    if blocked:
                        # Same one-second headway and stopping-distance bound as
                        # the page's safeSpeed(room - 0.2, stationary leader).
                        cap = max(
                            0.0,
                            math.sqrt(max(0.0, 2.5**2 + 5 * (room - 0.2)))
                            - 2.5,
                        )
                        if cap < movements[index]['cruise']:
                            traci.vehicle.setMaxSpeed(vehicle, max(0.08, cap))
                            traci.vehicle.setSpeed(
                                vehicle, 0 if cap < 0.08 else -1
                            )
                            capped.add(vehicle)
                    elif room <= speed * step + 0.22:
                        owners[vehicle] = index
                        waiting.pop(vehicle, None)
                        events.append([time, 'enter', vehicle])
                    if room <= 1:
                        earlier.append(index)
                for vehicle in (held - capped) & nearby.keys():
                    kind = movements[int(vehicle.rsplit('.', 1)[1])]['kind']
                    traci.vehicle.setMaxSpeed(vehicle, max_speed[kind])
                    traci.vehicle.setSpeed(vehicle, -1)
                held = capped
        finally:
            traci.close()
    finally:
        os.chdir(workdir)
    (directory / (prefix + '.reservations.json')).write_text(json.dumps(events))
    if not events:
        raise RuntimeError('No junction reservation was exercised')
