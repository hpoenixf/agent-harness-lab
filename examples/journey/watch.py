"""Offline illustration for Appendix 7. No model, live prices or push provider."""
import sys

def replay(version, policy, days):
    active, sent, last = True, [], None
    for day in range(1, days+1):
        for price in (99, 100, 101, 99, 100):
            crossed = last is not None and last < 100 <= price
            last = price
            if not active or not crossed or day in sent:
                continue
            sent.append(day)
            if version == "old" or policy == "once":
                active = False
    return [sent.count(day) for day in range(1, days+1)]

if __name__ == '__main__':
    version, policy, span = sys.argv[1:]
    assert version in ('old','fixed') and policy in ('once','daily') and span in ('1','2')
    days = int(span)
    expected = ([1,1] if policy == 'daily' else [1,0])[:days]
    actual = replay(version, policy, days)
    print(version, policy, 'expected', expected, 'actual', actual)
    raise SystemExit(0 if expected == actual else 1)
