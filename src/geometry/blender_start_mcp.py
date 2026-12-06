"""Run INSIDE Blender at launch"""
import bpy

bpy.ops.preferences.addon_enable(module="blender_mcp_addon")
scene = bpy.context.scene
scene.blendermcp_auto_start_server = True          # add-on default; starts its localhost socket on a timer
for flag in ("blendermcp_use_polyhaven", "blendermcp_use_hyper3d", "blendermcp_use_sketchfab"):
    if hasattr(scene, flag):
        setattr(scene, flag, False)
print("TBAS: MCP for Blender add-on enabled (localhost)")
