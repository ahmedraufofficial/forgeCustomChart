import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();



resolver.define('getBudgetData', async ({ payload }) => {
  const { issueKey } = payload;

  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}/properties/budgetData`
  );

  if (!res.ok) {
    return { error: `Failed to fetch budget data`, status: res.status };
  }

  const json = await res.json();
  return json.value;
});

resolver.define('getDndpIssuesByStatus', async () => {
  const jql = `
    project = DNDP
    ORDER BY status
  `;

  const res = await api.asApp().requestJira(
    route`/rest/api/3/search/jql`,
    {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        jql,
        maxResults: 1000,
        fields: ['status'],
      }),
    }
  );

  if (!res.ok) {
    return { error: 'Failed to fetch DNDP issues', status: res.status };
  }

  const json = await res.json();

  // 🔹 Aggregate issues by status
  const statusCounts = {};
  json.issues.forEach(issue => {
    const statusName = issue.fields.status.name;
    statusCounts[statusName] = (statusCounts[statusName] || 0) + 1;
  });

  return statusCounts;
});


resolver.define('getText', (req) => {
  console.log(req);

  return 'Hello world!';
});

export const handler = resolver.getDefinitions();
