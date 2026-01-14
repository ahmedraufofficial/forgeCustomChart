import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();

// --------------------------------
// Jira fetch helper (SAFE)
// --------------------------------
async function fetchJiraIssues(jql) {
  try {
    console.log('Executing JQL:', jql);
    
    const res = await api.asApp().requestJira(
      route`/rest/api/3/search/jql`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jql,
          maxResults: 1000,
          fields: ['status', 'customfield_10240'],
        }),
      }
    );

    if (!res.ok) {
      const errorText = await res.text();
      console.error('Jira API error:', res.status, errorText);
      return [];
    }

    const json = await res.json();
    console.log(`Fetched ${json.issues?.length || 0} issues`);
    return Array.isArray(json.issues) ? json.issues : [];
  } catch (e) {
    console.error('Jira fetch failed', e);
    return [];
  }
}

function countByStatus(issues) {
  const map = {};
  issues.forEach(issue => {
    const status = issue?.fields?.status?.name;
    if (status) map[status] = (map[status] || 0) + 1;
  });
  return map;
}

// --------------------------------
// RESOLVERS (FIXED)
// --------------------------------
resolver.define('getDndpBugsByStatus', async ({ payload }) => {
  console.log('getDndpBugsByStatus payload:', payload);
  const squad = payload?.squad;
  let jql = `project = DM20 AND issuetype = Bug`;
  if (squad && squad !== '') {
    jql += ` AND "customfield_10240" = "${squad}"`;
  }
  console.log('Final JQL:', jql);
  const issues = await fetchJiraIssues(jql);
  return countByStatus(issues);
});

resolver.define('getDndpWeeklyBugsByStatus', async ({ payload }) => {
  console.log('getDndpWeeklyBugsByStatus payload:', payload);
  const squad = payload?.squad;
  let jql = `project = DM20 AND issuetype = Bug AND created >= startOfWeek()`;
  if (squad && squad !== '') {
    jql += ` AND "customfield_10240" = "${squad}"`;
  }
  console.log('Final JQL:', jql);
  const issues = await fetchJiraIssues(jql);
  return countByStatus(issues);
});

resolver.define('getDndpStoriesByStatus', async ({ payload }) => {
  console.log('getDndpStoriesByStatus payload:', payload);
  const squad = payload?.squad;
  let jql = `project = DM20 AND issuetype = Story`;
  if (squad && squad !== '') {
    jql += ` AND "customfield_10240" = "${squad}"`;
  }
  console.log('Final JQL:', jql);
  const issues = await fetchJiraIssues(jql);
  return countByStatus(issues);
});

// --------------------------------
// Squad dropdown (ID-based)
// --------------------------------
resolver.define('getSquadDropdownValues', async () => {
  const issues = await fetchJiraIssues(
    `project = DM20 AND issuetype IN (Bug, Story)`
  );

  const map = new Map();

  issues.forEach(issue => {
    const field = issue?.fields?.customfield_10240;
    if (field?.id && field?.value) {
      map.set(field.id, {
        label: field.value,
        value: field.value, // Using the actual value for filtering
      });
    }
  });

  const values = Array.from(map.values());
  console.log('Available squads:', values);
  return values;
});

export const handler = resolver.getDefinitions();