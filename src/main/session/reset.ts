export interface SessionResetDeps {
  /** Stops the answer that is streaming now, if any. */
  cancelAnswer(): void
  /** Makes the answer and judge models forget the conversation so far. */
  forgetModelContext(): void
  /** Forgets which questions were already answered, so the same wording is answered again. */
  forgetAskedQuestions(): void
  dropQueuedScreenshot(): void
  /** Empties the answer panel. */
  clearAnswer(): void
  /** Starts the fresh models, so the first answer does not pay their start-up. */
  warm(): void
}

/**
 * Everything a finished session leaves behind that is not the transcript itself. Each step runs even
 * if an earlier one throws: a model that failed to reset must not stop the others from forgetting.
 */
export function createSessionReset(deps: SessionResetDeps): () => void {
  return () => {
    for (const step of [deps.cancelAnswer, deps.forgetModelContext, deps.forgetAskedQuestions, deps.dropQueuedScreenshot, deps.clearAnswer, deps.warm]) {
      try {
        step()
      } catch {
        // Best effort by design; see above.
      }
    }
  }
}
