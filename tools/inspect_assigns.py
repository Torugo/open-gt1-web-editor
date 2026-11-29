"""List paths and values whose names suggest assigns/controllers in a .tsl patch.

Usage: python tools/inspect_assigns.py patch.tsl

Export the same patch twice (before/after changing ONE assign field on the unit)
and diff the outputs: the difference reveals the right key to map in the adapter.
"""
import json
import re
import sys

PATTERN = re.compile(r"assign|ctl|exp|source|target", re.I)


def walk(node, path):
    if isinstance(node, dict):
        for key, value in node.items():
            yield from walk(value, path + [key])
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from walk(value, path + [index])
    elif any(PATTERN.search(str(part)) for part in path):
        yield path, node


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    with open(sys.argv[1], encoding="utf-8") as fh:
        data = json.load(fh)
    for path, value in walk(data, []):
        print(" > ".join(map(str, path)), "=", json.dumps(value))


if __name__ == "__main__":
    main()
