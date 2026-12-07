import { aggregateAnswers } from "./aggregate.js";
import { RESEARCH_MODEL, ResearchError } from "./research.js";

/**
 * Where a question's answers come from:
 *   1. survey   – once at least `minResponses` matching players answered the
 *                 question's survey field (and there are 5+ distinct answers)
 *   2. research – the latest completed research-agent run
 *   3. nothing yet – research is running, failed, or hasn't been started
 */
export function createService({ repo, research, minResponses = 50, log = console }) {
  const inflight = new Map(); // questionId → Promise

  function startResearch(question) {
    if (inflight.has(question.id)) return { started: false, promise: inflight.get(question.id) };

    const runId = repo.startResearchRun(question.id, RESEARCH_MODEL);
    log.info?.(`[research] ${question.id}: started run ${runId}`);
    const promise = Promise.resolve()
      .then(() => research(question))
      .then(({ result, usage, model }) => {
        repo.finishResearchRun(runId, { result, usage, model });
        // Adopt the agent's suggested survey field unless a person set one.
        // Filters a person typed (e.g. a city) win over the agent's.
        const current = repo.getQuestion(question.id);
        if (current && !current.survey_field && result.survey_mapping?.field) {
          const f = current.filters;
          const humanSetFilters = Boolean(f.city || f.age_ranges.length || f.regions.length || f.life_stages.length);
          repo.setSurveyMapping(question.id, result.survey_mapping.field, humanSetFilters ? f : result.survey_mapping.filters);
        }
        log.info?.(`[research] ${question.id}: done (${usage?.web_search_requests ?? 0} searches)`);
      })
      .catch((err) => {
        const usage = err instanceof ResearchError ? err.usage : null;
        repo.failResearchRun(runId, err?.message ?? String(err), usage);
        log.error?.(`[research] ${question.id}: failed: ${err?.message ?? err}`);
      })
      .finally(() => inflight.delete(question.id));

    inflight.set(question.id, promise);
    return { started: true, promise };
  }

  function surveyView(question, researchAnswers) {
    if (!question.survey_field) return null;
    const values = repo.surveyValues(question.survey_field, question.filters);
    // Research buckets double as survey groups so both sources share labels.
    const groups = (researchAnswers ?? []).map((a) => ({ label: a.label, aliases: a.aliases }));
    const { n, buckets } = aggregateAnswers(values, groups);
    return {
      field: question.survey_field,
      filters: question.filters,
      n,
      needed: minResponses,
      answers: buckets.slice(0, 5).map(({ label, pct, aliases }) => ({ label, pct, aliases })),
    };
  }

  /**
   * Answers for a question. With `autoResearch`, a question that has never
   * been researched gets a research run started in the background.
   */
  function answersFor(question, { autoResearch = false } = {}) {
    const done = repo.latestCompletedResearch(question.id);
    const research = done?.result ?? null;
    const survey = surveyView(question, research?.answers);

    let lastRun = repo.latestResearchRun(question.id);
    if (autoResearch && !lastRun && !research) {
      startResearch(question);
      lastRun = repo.latestResearchRun(question.id);
    }

    const base = {
      question: { id: question.id, prompt: question.prompt },
      research: research
        ? {
            method: research.method,
            confidence: research.confidence,
            summary: research.summary,
            sources: research.sources,
            answers: research.answers,
            model: done.model,
            finished_at: done.finished_at,
          }
        : null,
      research_status: lastRun ? { status: lastRun.status, error: lastRun.error, started_at: lastRun.started_at } : null,
      survey,
    };

    if (survey && survey.n >= minResponses && survey.answers.length >= 5) {
      return { ...base, status: "ready", source: "survey", answers: survey.answers };
    }
    if (research) {
      return {
        ...base,
        status: "ready",
        source: "research",
        answers: research.answers.map(({ label, pct, aliases }) => ({ label, pct, aliases })),
      };
    }
    const status = lastRun?.status === "running" ? "researching" : lastRun?.status === "failed" ? "failed" : "no_data";
    return { ...base, status, source: null, answers: [] };
  }

  return {
    answersFor,
    startResearch,
    isResearching: (id) => inflight.has(id),
    /** Resolves when all in-flight research finishes (tests, shutdown). */
    settle: () => Promise.all([...inflight.values()]),
  };
}
