# Planning graph
```mermaid
flowchart TD
 Supervisor --> Parallel[Destination / Transport / Accommodation / Budget / Experiences / Food / Safety / Weather]
 Parallel --> Packing
 Parallel --> Itinerary
 Packing --> Itinerary
 Itinerary -->|forecast| Replanning
 Itinerary -->|no forecast| Review --> Replanning
 Replanning --> Validation
 Validation -->|invalid once| Correction --> Replanning
 Validation -->|valid| Save
 Validation -->|still invalid| Failed
```
Shared state contains validated Preferences and a dictionary merged by node name. Eight specialists run independently. Packing uses weather. The scheduler reserves meal and rest blocks and uses experience suggestions and the calculated activities allocation. At 50% precipitation probability the rain rule proposes indoor substitutes for outdoor blocks. A selected-day change skips completed stops. The supervisor graph uses a recursion cap of 12 and two attempts per node. A correction shifts overlapping blocks forward once. Invalid final schedules fail.

The Gemini client validates suggested places and explanations. Companion tool selection accepts one allow-listed intent. It cannot call the database or a shell. The remaining specialists are rule-based. Source summaries and timing are observable without model reasoning. Validation checks dates, schedule bounds and totals. Real-world transportation feasibility remains a manual review.

