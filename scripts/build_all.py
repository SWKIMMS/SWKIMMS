"""Regenerate every asset and the README from data/pulses.json."""
import hero
import keys
import panel
import plates
import readme
from patterns import load_state


def main() -> None:
    state = load_state()
    hero.main(state)
    panel.main(state)
    keys.main(state)
    plates.main()
    readme.main()


if __name__ == "__main__":
    main()
