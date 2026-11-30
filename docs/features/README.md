# Features

One page per `src/features/*` folder. Each page starts with **Purpose** and
**Used by**, then **Key files**, then sections only where they help (**Data**,
**Gotchas**, or a topic such as solver rules), and ends with **Tests**.

## Core planning

| Feature | One-liner |
| --- | --- |
| [planning](planning.md) | The plan engine (`engine/`, `usePlanCalculation`) and the plan editor panels/tools |
| [planning_data](planning_data.md) | Plan create/save/clone/reload (`usePlan`) and plan diffs |
| [empire](empire.md) | Empire dashboard components: cost overview, material I/O, opportunities |
| [manage](manage.md) | Create empires and CX preferences, assign plans to empires |
| [exchanges](exchanges.md) | Edit CX preferences (exchange and ticker prices), CSV import/export |
| [cx](cx.md) | Price resolution (`PriceBook`, `usePrice`) and CX helpers |
| [preferences](preferences.md) | User and per-plan preferences synced to the backend |
| [sharing](sharing.md) | Public plan links, opened by viewers as a working copy |

## Tools

| Feature | One-liner |
| --- | --- |
| [fio](fio.md) | FIO-powered burn and storage views |
| [fio_repair](fio_repair.md) | FIO bases' repair due dates, bills and XIT Repair |
| [xit](xit.md) | Generate XIT action JSON (buy/transfer) |
| [roi_overview](roi_overview.md) | ROI of every production recipe |
| [resource_roi_overview](resource_roi_overview.md) | ROI of extracting a resource per planet |
| [base_roi](base_roi.md) | Base ROI (`/base-roi`, in the nav): every base layout ranked by break-even |
| [repair_analysis](repair_analysis.md) | Repair cost vs building age |
| [hq_upgrade_calculator](hq_upgrade_calculator.md) | Materials and cost for HQ level upgrades |
| [government](government.md) | POPR reports and the upkeep price calculator |
| [production_chain](production_chain.md) | Chain planner: per-day targets, make or buy, buildings, prices |
| [market_report](market_report.md) | Public market report at `/market`: index, workforce cost, treemap, movers |
| [market_exploration](market_exploration.md) | Historical CX charts |
| [market_live](market_live.md) | Live CX feed over SSE with user alert rules |
| [planet_search](planet_search.md) | Live planet search over a cached index: filters, list/matrix, compare |
| [pathfinding](pathfinding.md) | Jump distances between systems |

## Infrastructure & shared UI

| Feature | One-liner |
| --- | --- |
| [api](api.md) | Backend `call*()` functions and Zod schemas |
| [wrapper](wrapper.md) | Data-loading gates used by every view |
| [save_bar](save_bar.md) | Sticky unsaved-changes bar (Manage, Exchanges, plan COGM prices) |
| [save_conflict](save_conflict.md) | Dialog when a plan, empire or CX was saved or deleted in another tab |
| [material_tile](material_tile.md) | The standard material ticker chip and its market card |
| [plan_analytics](plan_analytics.md) | Community planet insights in the plan editor: insights box, "popular here" hints, starter setup |
| [help](help.md) | Markdown help drawer and tutorial |
| [homepage](homepage.md) | Logged-out landing page: guided tours, market today panel, counts and styles |
| [account](account.md) | Login, registration, email verification and recovery, password reset |
| [profile](profile.md) | Profile page sections |
| [api_keys](api_keys.md) | Personal API key management |
| [user_activity](user_activity.md) | Idle detection that throttles background refetching |
| [analytics](analytics.md) | Consent dialog, banner and footer link (logic in `src/lib/analytics/`) |
