"""Simulate overlapping Actions checkouts against a temporary local remote."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

script = Path(__file__).with_name("publish-data.sh").resolve()


def git(repo, *args):
    run(["git", *args], cwd=repo, check=True)


with TemporaryDirectory() as tmp:
    base = Path(tmp)
    remote = base / "origin"
    git(base, "init", "--bare", "-b", "main", str(remote))

    def checkout(name):
        repo = base / name
        git(base, "clone", "--depth=1", remote.as_uri(), name)
        git(repo, "config", "user.name", "Test")
        git(repo, "config", "user.email", "test@example.invalid")
        return repo

    def commit(repo, name, value):
        (repo / "data").mkdir(exist_ok=True)
        (repo / "data" / name).write_text(value)
        git(repo, "add", "data")
        git(repo, "commit", "-m", name)

    seed = checkout("seed")
    commit(seed, "base", "1")
    git(seed, "push", "origin", "HEAD:main")
    nba, nfl, stale = [checkout(name) for name in ("nba", "nfl", "stale")]
    commit(nba, "nba", "new")
    commit(nfl, "nfl", "new")
    commit(stale, "nba", "stale")
    for repo in (nba, nfl):
        run(["bash", script], cwd=repo, check=True)
    assert run(["bash", script], cwd=stale).returncode != 0
    result = checkout("result")
    for name in ("nba", "nfl"):
        assert (result / "data" / name).read_text() == "new"
    print("Independent updates preserved. Overlapping update rejected.")
