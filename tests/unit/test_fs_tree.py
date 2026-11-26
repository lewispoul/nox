from pathlib import Path

from agent.tools import fs


def test_list_tree_prunes_dependencies_and_respects_depth(tmp_path, monkeypatch):
    (tmp_path / "src" / "nested" / "too-deep").mkdir(parents=True)
    (tmp_path / "src" / "module.py").write_text("pass\n", encoding="utf-8")
    (tmp_path / "src" / "nested" / "inside.py").write_text("pass\n", encoding="utf-8")
    (tmp_path / "src" / "nested" / "too-deep" / "hidden.py").write_text(
        "pass\n", encoding="utf-8"
    )
    (tmp_path / "node_modules" / "package").mkdir(parents=True)
    (tmp_path / "node_modules" / "package" / "index.js").write_text(
        "", encoding="utf-8"
    )
    monkeypatch.setattr(fs, "ROOT", Path(tmp_path))

    tree = fs.list_tree(".", max_depth=2)

    assert "src/module.py" in tree
    assert "src/nested/inside.py" in tree
    assert "too-deep" not in tree
    assert "node_modules" not in tree
