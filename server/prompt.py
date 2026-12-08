#!/usr/bin/env python3
"""Print the morning-brief prompt: brief_prompt.md with the profile from config.json filled in."""
import os
from cc_common import HERE, CFG

p = CFG.get("profile") or {}
text = open(os.path.join(HERE, "brief_prompt.md")).read()
print(text.replace("{{NAME}}", p.get("name") or "the user").replace("{{ABOUT}}", p.get("about") or "A busy student and professional who wants the day's essentials in under 60 seconds."))
