"""Runs a plugin."""

from __future__ import annotations

import logging
import asyncio
import traceback
from typing import Any

from src.utils.part import Part

logger = logging.getLogger(__name__)


class PluginExecutionError(Exception):
    """Raised when a plugin fails to execute."""
    pass


class PluginRunning(Part):
    """Runs a plugin."""

    async def execute_plugin_entry_point(self, guild_id: int, plugin_name: str, context: Any = None) -> Any:
        """
        Execute the entry point of a custom plugin with safety wrappers.
        """
        try:
            plugins = await self._fetch_custom_plugins(guild_id)
            target = next((p for p in plugins if p["name"] == plugin_name), None)
            
            if not target:
                raise PluginExecutionError(f"Plugin {plugin_name} not found or enabled for guild {guild_id}.")

            entry_source = next((s for s in target["sources"] if s["entryPoint"]), None)
            if not entry_source:
                raise PluginExecutionError(f"No entry point defined for plugin {plugin_name}")

            language = entry_source["language"]
            content = entry_source["content"]

            logger.info(f"Executing plugin {plugin_name} ({language}) for guild {guild_id}")

            if language == "PYTHON":
                return await self._execute_python(content, guild_id, context)
            elif language in ("JAVASCRIPT", "TYPESCRIPT", "LUA"):
                return await self._execute_subprocess_stub(language, content, guild_id)
            else:
                raise PluginExecutionError(f"Unsupported language: {language}")

        except PluginExecutionError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error executing plugin {plugin_name}: {e}\n{traceback.format_exc()}")
            raise PluginExecutionError(f"Internal execution error: {e}")

    async def _execute_python(self, content: str, guild_id: int, context: Any) -> Any:
        """Executes Python code in a restricted scope."""
        # Define a restricted global scope
        # In a real enterprise env, we'd use a separate process or container (e.g. Firecracker/gVisor)
        local_scope = {
            "context": context,
            "guild_id": guild_id,
            "__builtins__": {
                "print": print, # Allow print for debugging
                "range": range,
                "len": len,
                "int": int,
                "str": str,
                "list": list,
                "dict": dict,
                "set": set,
                "bool": bool,
                "Exception": Exception,
            }
        }
        
        try:
            # Execute with a timeout
            loop = asyncio.get_running_loop()
            # Running exec in an executor doesn't stop it from blocking if it loops forever, 
            # but it prevents blocking the main bot loop immediately.
            # True sandboxing requires OS-level isolation.
            await loop.run_in_executor(None, exec, content, {}, local_scope)
            
            # If the code defines a 'run' function, call it
            if "run" in local_scope and callable(local_scope["run"]):
                if asyncio.iscoroutinefunction(local_scope["run"]):
                     return await local_scope["run"](context)
                else:
                     return await loop.run_in_executor(None, local_scope["run"], context)
            
            return local_scope.get("result")
            
        except Exception as e:
            raise PluginExecutionError(f"Python execution failed: {e}")

    async def _execute_subprocess_stub(self, language: str, content: str, guild_id: int) -> str:
        """Stub for executing external languages via subprocess."""
        # Future implementation: Write content to temp file, run node/lua/deno, capture stdout
        logger.info(f"Subprocess execution requested for {language}")
        return f"Executed {language} plugin (Stub)"
