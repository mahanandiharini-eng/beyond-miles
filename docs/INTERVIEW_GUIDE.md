# Demo in five minutes
1. Register a throwaway local account. Explore Jaipur, save it as a favorite and select Plan this trip.
2. Choose Delhi to Jaipur for four days, two travelers and INR 30,000. Explain which rates are illustrative.
3. Generate. Open Agents and point out measured durations and sources. Review transport, stay, sample alternatives and the reserve in Budget.
4. On day two, mark one stop complete and approve. Ask Companion to handle rain on day two. Show that the completed block stays put. Compare the preview before saving a second revision.
5. Try an overlapping time. Explain the rejection, discard the preview and reopen version history.
6. Save a meal expense, check two packing items and open Journey. Use dates including today to demonstrate current activities. Add journal feedback and download both PDF reports.
7. With provider configuration, refresh the forecast and confirm map stops before calculating a route. Without configuration, explain the fallback.

## Resume wording
Built Beyond Miles, a React and FastAPI journey manager using LangGraph for parallel travel planning, deterministic schedule validation, approval-based itinerary revisions, expense tracking and PDF reporting. Designed SQLAlchemy migrations targeting MySQL with local SQLite integration tests.

## Interview prompts
**Why use a graph?** Weather informs packing, multiple independent outputs feed the itinerary, and failed schedule validation has a bounded correction path. Graph edges make those dependencies testable.

**What is actually AI-driven?** The optional Gemini integration suggests sights and selects companion tools. Deterministic functions handle arithmetic, validation, local fallback and trip changes. The graph runs in both modes.

**How are revisions protected?** The API filters by owner and checks an optimistic revision before adding a version. Previewing proposals leaves saved rows untouched. Stale clients receive HTTP 409.

**How are hallucinations handled?** Model output has a schema and remains labeled as a suggestion. Live weather comes from the provider. Prices and travel blocks are explicitly samples. A valid schema alone cannot guarantee factual accuracy.

**What failed in testing?** Concurrent SQLite event writes contended in memory. A short lock now serializes only event persistence. Tests also caught a missing foreign key pragma, a request header with trailing whitespace during live verification and a removed module export.

**What would you scale first?** Replace in-process jobs with a durable queue and per-run idempotency. Persist throttles and provider caches across instances. Add paginated histories and evaluate route feasibility with verified schedules.

