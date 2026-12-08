/** Field name (as the API spells it) → message, from FastAPI's 422 validation errors. */
export type FieldErrors = Record<string, string>;

/** Error from the backend, carrying FastAPI's `detail` when there is one. */
export class ApiError extends Error {
  readonly status: number;
  /** Per-field messages when the API rejected the request body (HTTP 422). */
  readonly fieldErrors: FieldErrors;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

interface ValidationIssue {
  loc: (string | number)[];
  msg: string;
}

function isValidationIssue(value: unknown): value is ValidationIssue {
  return (
    typeof value === "object" &&
    value !== null &&
    "loc" in value &&
    Array.isArray(value.loc) &&
    "msg" in value &&
    typeof value.msg === "string"
  );
}

/** Pydantic prefixes messages with "Value error, " for custom validators; the prefix adds nothing. */
function cleanMessage(message: string): string {
  return message.replace(/^Value error, /, "");
}

/**
 * FastAPI reports body errors with loc ["body", "<field>", ...]. Errors that belong to the whole
 * body (model validators) have no field and are joined into the main message instead.
 */
export function parseValidationIssues(issues: unknown[]): { message: string; fieldErrors: FieldErrors } {
  const fieldErrors: FieldErrors = {};
  const general: string[] = [];
  for (const issue of issues) {
    if (!isValidationIssue(issue)) continue;
    const [where, field] = issue.loc;
    if ((where === "body" || where === "query" || where === "path") && typeof field === "string") {
      fieldErrors[field] ??= cleanMessage(issue.msg);
    } else {
      general.push(cleanMessage(issue.msg));
    }
  }
  const fieldCount = Object.keys(fieldErrors).length;
  const message = general.length
    ? general.join("; ")
    : `The API rejected ${fieldCount === 1 ? "one field" : `${fieldCount} fields`}; see the messages next to them.`;
  return { message, fieldErrors };
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "detail" in body) {
      if (typeof body.detail === "string") return new ApiError(response.status, body.detail);
      if (Array.isArray(body.detail)) {
        const { message, fieldErrors } = parseValidationIssues(body.detail);
        return new ApiError(response.status, message, fieldErrors);
      }
    }
  } catch {
    // Not JSON (e.g. the dev proxy's own error page); the status text is the best we have.
  }
  return new ApiError(response.status, response.statusText || `Request failed with status ${response.status}`);
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "The WalletGuard API is not reachable. Is the backend running?");
  }
  if (!response.ok) throw await toApiError(response);
  return (await response.json()) as T;
}

/** GET a JSON resource under /api. Same-origin in production; proxied by Vite in development. */
export function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { headers: { Accept: "application/json" }, signal });
}

/** POST a JSON body under /api. */
export function postJson<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
