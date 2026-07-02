/**
 * @param {string} value
 */
function encodeBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/**
 * Browser GitHub client for Shovel PR flow.
 * @param {{ token: string; repo: string; baseBranch?: string }} options
 */
export function createGitHubClient({ token, repo, baseBranch = "main" }) {
  const [owner, name] = repo.split("/");
  if (!owner || !name) {
    throw new Error("Repo must be in org/repo format");
  }

  const apiBase = "https://api.github.com";

  async function request(path, init = {}) {
    const response = await fetch(`${apiBase}${path}`, {
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.headers ?? {}),
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`GitHub API ${response.status}: ${body}`);
    }

    if (response.status === 204) return null;
    return response.json();
  }

  return {
    /**
     * @param {string} filePath
     * @param {string} [ref]
     */
    async fetchFile(filePath, ref = baseBranch) {
      const data = await request(
        `/repos/${owner}/${name}/contents/${encodeURIComponent(filePath)}?ref=${encodeURIComponent(ref)}`,
      );
      if (!data?.content) throw new Error(`File not found: ${filePath}`);
      return atob(data.content.replace(/\n/g, ""));
    },

    /**
     * @param {{ filePath: string; content: string; title: string; body: string }} params
     */
    async createPullRequest({ filePath, content, title, body }) {
      const baseRef = await request(`/repos/${owner}/${name}/git/ref/heads/${baseBranch}`);
      const baseSha = baseRef.object.sha;
      const branchName = `shovel/edit-${Date.now()}`;

      await request(`/repos/${owner}/${name}/git/refs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ref: `refs/heads/${branchName}`,
          sha: baseSha,
        }),
      });

      const existing = await request(
        `/repos/${owner}/${name}/contents/${encodeURIComponent(filePath)}?ref=${encodeURIComponent(branchName)}`,
      );

      await request(`/repos/${owner}/${name}/contents/${encodeURIComponent(filePath)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Shovel: update ${filePath}`,
          content: encodeBase64(content),
          branch: branchName,
          sha: existing.sha,
        }),
      });

      const pr = await request(`/repos/${owner}/${name}/pulls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          head: branchName,
          base: baseBranch,
          body,
        }),
      });

      return pr;
    },
  };
}
