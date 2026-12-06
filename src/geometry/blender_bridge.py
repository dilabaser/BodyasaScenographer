"""
blender_bridge.py — Geometry Executor -> Blender through MCP (MCP for Blender, community add-on; not a Blender
Foundation product).

    python -m src.geometry.blender_bridge EXAMPLE_DOOR_STAIR_TENT

1. If nothing listens on localhost:9876, Blender is launched with src/geometry/blender_start_mcp.py (add-on enabled).
2. This module is an MCP CLIENT: it starts the `blender-mcp` MCP server over stdio (telemetry disabled) and calls its
   tools `get_scene_info` and `execute_blender_code`.
3. The executed code imports the session's OBJ/MTL exports (original + generated variants) into a collection, places the
   variants side by side, saves <session>/blender_scene.blend and renders <session>/blender_render.png (Workbench).
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG = json.loads((ROOT / "config" / "interface_models.json").read_text(encoding="utf-8"))
SESSIONS = ROOT / "data" / "interface_sessions"
VARIANTS = ["original_composition", "generated_goal_oriented_explorer", "generated_choreographic_explorer"]
PORT = 9876


def port_open(port: int = PORT) -> bool:
    with socket.socket() as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", port)) == 0


def ensure_blender(timeout: float = 120) -> str:
    if port_open():
        return "already running"
    exe = CONFIG.get("blender", "")
    if not Path(exe).is_file():
        raise RuntimeError(f"Blender not found at {exe!r} (config/interface_models.json)")
    subprocess.Popen([exe, "--python", str(ROOT / "src" / "geometry" / "blender_start_mcp.py")],
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    t0 = time.time()
    while time.time() - t0 < timeout:
        if port_open():
            return f"launched in {time.time() - t0:.0f} s"
        time.sleep(1)
    raise RuntimeError("Blender started but the MCP add-on socket did not open on localhost:9876")


def scene_code(session: str) -> str:
    d = (SESSIONS / session).as_posix()
    return f'''
import bpy, os, json, mathutils
S = r"{d}"
NAMES = {VARIANTS!r}
cname = "TBAS_{session}"
old = bpy.data.collections.get(cname)
if old:
    for o in list(old.all_objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(old.children_recursive):
        bpy.data.collections.remove(c)
    bpy.data.collections.remove(old)
root = bpy.data.collections.new(cname)
bpy.context.scene.collection.children.link(root)
report, col = {{}}, 0
for name in NAMES:
    p = os.path.join(S, name + ".obj")
    if not os.path.exists(p):
        continue
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(filepath=p, up_axis="Z", forward_axis="Y")
    new = [o for o in bpy.data.objects if o not in before]
    sub = bpy.data.collections.new(name)
    root.children.link(sub)
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        sub.objects.link(o)
        o.location.y += col * 18
    cu = bpy.data.curves.new(name + "_label", "FONT")
    cu.body = name.replace("_", " ")
    lab = bpy.data.objects.new(name + "_label", cu)
    lab.location = (-3.5, col * 18 + 2, 0)
    lab.rotation_euler = (1.2, 0, -1.5708)
    lab.scale = (0.9, 0.9, 0.9)
    sub.objects.link(lab)
    report[name] = {{"objects": len(new), "faces": sum(len(o.data.polygons) for o in new if o.type == "MESH"),
                    "rules": sorted({{o.name.split("_rule_")[1].split("_")[0] for o in new if "_rule_" in o.name}})}}
    col += 1
sc = bpy.context.scene
cam = bpy.data.objects.get("TBAS_camera") or bpy.data.objects.new("TBAS_camera", bpy.data.cameras.new("TBAS_camera"))
if cam.name not in sc.collection.objects:
    sc.collection.objects.link(cam)
cy = (col - 1) * 18 / 2 + 7
cam.data.type = "ORTHO"
cam.data.ortho_scale = col * 18 * 1.25
cam.location = (-22, cy - 16, 26)
cam.rotation_euler = (mathutils.Vector((10, cy, 1.5)) - cam.location).to_track_quat("-Z", "Y").to_euler()
for o in sc.objects:                                   # render only this comparison (nothing is deleted)
    o.hide_render = not any(c == root or c.name in [x.name for x in root.children] for c in o.users_collection) and o != cam
sc.camera = cam
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"
sc.display.shading.color_type = "TEXTURE"
sc.render.resolution_x, sc.render.resolution_y = 1600, 1400
sc.render.filepath = os.path.join(S, "blender_render.png")
bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(S, "blender_scene.blend"), copy=True)
print("TBAS_RESULT " + json.dumps({{"collection": cname, "variants": report, "blend": "blender_scene.blend", "render": "blender_render.png"}}))
'''


async def _mcp_build(session: str) -> dict:
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    exe = shutil.which("blender-mcp") or str(Path(sys.executable).parent / "Scripts" / "blender-mcp.exe")
    env = {**os.environ, "DISABLE_TELEMETRY": "true", "BLENDER_HOST": "localhost", "BLENDER_PORT": str(PORT)}
    params = StdioServerParameters(command=exe, args=[], env=env)
    async with stdio_client(params) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            tools = [t.name for t in (await s.list_tools()).tools]
            info = await s.call_tool("get_scene_info", {})
            res = await s.call_tool("execute_blender_code", {"code": scene_code(session),
                                                             "user_prompt": f"TBAS: build comparison scene for session {session}"})
            text = "\n".join(getattr(c, "text", "") for c in res.content)
            i = text.find("TBAS_RESULT ")
            if res.isError or i < 0:
                raise RuntimeError("Blender MCP call failed: " + text[:800])
            blob = text[i + 12:]
            blob = blob[:blob.rfind("}") + 1]
            try:
                out = json.loads(blob)
            except json.JSONDecodeError:
                out = json.loads(blob.encode().decode("unicode_escape"))
            out["mcp"] = {"server": "blender-mcp (stdio)", "tools_called": ["get_scene_info", "execute_blender_code"],
                          "tools_available": len(tools), "scene_info_excerpt": "\n".join(getattr(c, "text", "") for c in info.content)[:300]}
            return out


def build(session: str) -> dict:
    if not (SESSIONS / session).is_dir():
        raise FileNotFoundError(session)
    started = ensure_blender()
    out = asyncio.run(_mcp_build(session))
    out["blender"] = started
    (SESSIONS / session / "blender_result.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
    return out


if __name__ == "__main__":
    print(json.dumps(build(sys.argv[1] if len(sys.argv) > 1 else "EXAMPLE_DOOR_STAIR_TENT"), indent=1))
