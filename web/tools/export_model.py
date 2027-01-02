from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import trimesh

# uv run --with trimesh --with fast-simplification python tools/export_model.py [korobar のフォルダ]
KOROBAR = Path(sys.argv[1] if len(sys.argv) > 1 else "../../korobar").resolve()
MOCK = KOROBAR / "build/mock"
OUT = Path(__file__).resolve().parents[1] / "public/model/korobar.glb"

SIDE_X = {"left": -38.15, "right": -20.55, "rocker": 19.5}
SIDE_NAMES = {
    (True, "left"): "far_left",
    (True, "right"): "far_right",
    (True, "rocker"): "back",
    (False, "left"): "near_left",
    (False, "right"): "near_right",
    (False, "rocker"): "forward",
}
MAX_FACES = {"cover": 40000, "plate": 12000, "holder": 8000}
RAYS_PER_FACE = 24
RAY_BATCH = 2000


def load(name: str) -> trimesh.Trimesh:
    mesh = trimesh.load_mesh(MOCK / f"korobar_mock_{name}.stl")
    mesh.merge_vertices()
    return mesh


def split_by(mesh: trimesh.Trimesh, key) -> dict[str, trimesh.Trimesh]:
    names = np.array([key(c) for c in mesh.triangles_center])
    return {n: mesh.submesh([np.flatnonzero(names == n)], append=True) for n in np.unique(names)}


def side_key(c: np.ndarray) -> str:
    where = min(SIDE_X, key=lambda k: abs(c[0] - SIDE_X[k]))
    return SIDE_NAMES[(bool(c[1] > 0), where)]


def hemisphere(n: int, seed: int = 1) -> np.ndarray:
    i = np.arange(n) + 0.5
    phi = np.arccos(1 - 2 * i / n)
    theta = np.pi * (1 + 5**0.5) * i + seed
    return np.stack([np.cos(theta) * np.sin(phi), np.sin(theta) * np.sin(phi), np.cos(phi)], axis=1)


def visible_faces(mesh: trimesh.Trimesh, whole: trimesh.Trimesh) -> np.ndarray:
    """机より上の向きの光が 1 本でも抜けた面だけ残す（中の形は公開しない・ページは下から覗けない）。"""
    dirs = hemisphere(RAYS_PER_FACE * 2)
    dirs = dirs[dirs[:, 2] >= -0.02]
    centers = mesh.triangles_center
    normals = mesh.face_normals
    seen = np.zeros(len(centers), dtype=bool)
    for d in dirs:
        facing = (normals @ d) > 0.05
        idx = np.flatnonzero(facing & ~seen)
        if len(idx) == 0:
            continue
        for part in np.array_split(idx, -(-len(idx) // RAY_BATCH)):
            origins = centers[part] + normals[part] * 0.02
            hit = whole.ray.intersects_any(origins, np.repeat(d[None, :], len(part), axis=0))
            seen[part[~hit]] = True
    return np.flatnonzero(seen)


def main() -> None:
    parts: dict[str, trimesh.Trimesh] = {
        "cover": load("cover_flush"),
        "plate": load("plate"),
        "knob": load("knob"),
        "holder": load("holder"),
    }
    parts |= split_by(load("click_caps"), lambda c: "left_click" if c[0] < 0 else "right_click")
    parts |= split_by(load("side_caps"), side_key)
    for name, mesh in list(parts.items()):
        limit = MAX_FACES.get(name)
        if limit and len(mesh.faces) > limit:
            parts[name] = mesh.simplify_quadric_decimation(face_count=limit)
    whole = trimesh.util.concatenate(list(parts.values()))
    scene = trimesh.Scene()
    for name, mesh in parts.items():
        kept = visible_faces(mesh, whole)
        out = mesh.submesh([kept], append=True)
        scene.add_geometry(out, node_name=name, geom_name=name)
        print(f"{name:12s} {len(mesh.faces):6d} → {len(out.faces):6d} 面")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(scene.export(file_type="glb"))
    print(f"{OUT}  {OUT.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
