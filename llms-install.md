# NUS MCP: install for Cline and other agents

nus-mcp is a remote MCP server. There is nothing to clone, build or install, and no API key. The server URL is `https://www.nusmaps.com/mcp` (Streamable HTTP, no sign-in).

## Cline

Add this to the Cline MCP settings (`cline_mcp_settings.json`):

```json
{
  "mcpServers": {
    "nus-campus": {
      "url": "https://www.nusmaps.com/mcp",
      "type": "streamableHttp"
    }
  }
}
```

## Codex

Add this to `~/.codex/config.toml`, then restart Codex:

```toml
[mcp_servers.nus-campus]
url = "https://www.nusmaps.com/mcp"
```

## Direct MCP connection

Any client that supports remote MCP servers over Streamable HTTP can connect to `https://www.nusmaps.com/mcp` with no authentication. Pick "HTTP" or "Streamable HTTP" as the transport, leave the auth fields empty, and name the server `nus-campus`.

## Local tools (stdio, no account)

The timetable, CAP, prerequisite, exam calendar, walking time and academic week tools run on your own machine. Nothing goes to our servers. Needs Node 20 or newer.

Cline (`cline_mcp_settings.json`):

```json
{
  "mcpServers": {
    "nus-local": {
      "command": "npx",
      "args": ["-y", "nus-mcp"]
    }
  }
}
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.nus-local]
command = "npx"
args = ["-y", "nus-mcp"]
```

From a shell: `npx -y nus-mcp list`, then `npx -y nus-mcp run cap_calculator '{"modules":[{"grade":"A","credits":4}]}'`.

Local tools: `timetable_clash_check`, `timetable_build`, `cap_calculator`, `prerequisite_tree`, `exam_ics_export`, `walking_time`, `academic_week`.

## Hosted tools

All read-only: `get_bus_arrivals`, `list_bus_stops`, `get_active_buses`, `get_service_announcements`, `search_venues`, `get_directions_link`, `search_modules`, `get_module`, `list_nussu_events`, `list_nussu_clubs`.

Check it works: ask "When is the next D1 at the UTown bus stop?" or "What are the prerequisites for CS2030?"

Unofficial. Not affiliated with NUS or NUSSU. Rate limit: 60 requests a minute per IP.
