# NUS MCP: install for Cline and other agents

nus-mcp is a remote MCP server. There is nothing to clone, build or install, and no API key.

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

Tools (all read-only): `get_bus_arrivals`, `list_bus_stops`, `get_active_buses`, `get_service_announcements`, `search_venues`, `get_directions_link`, `search_modules`, `get_module`, `list_nussu_events`, `list_nussu_clubs`.

Check it works: ask "When is the next D1 at the UTown bus stop?" or "What are the prerequisites for CS2030?"

Unofficial. Not affiliated with NUS or NUSSU. Rate limit: 60 requests a minute per IP.
