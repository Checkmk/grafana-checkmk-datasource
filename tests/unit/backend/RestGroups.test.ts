import { BackendSrvRequest } from '@grafana/runtime';
import { expect } from '@jest/globals';
import { EditionFamily } from 'edition';
import { of } from 'rxjs';

import { MetricFindQuery } from '../../../src/RequestSpec';
import RestApiBackend from '../../../src/backend/rest';

const requests: BackendSrvRequest[] = [];

jest.mock('@grafana/runtime', () => ({
  ...jest.requireActual('@grafana/runtime'),
  getTemplateSrv: () => ({ replace: (value: string) => value.replace('$site', 'site_from_variable') }),
  getBackendSrv: () => ({
    fetch: (request: BackendSrvRequest) => {
      requests.push(request);
      const data = {
        choices: [
          { id: 'linux', value: 'Linux servers' },
          { id: 'windows', value: 'Windows servers' },
        ],
      };
      return of({ data, headers: new Headers() });
    },
  }),
}));

const backend = new RestApiBackend({
  getEdition: () => 'RAW',
  getUrl: () => '/api/datasources/proxy/uid/abc',
  getEditionFamily: () => EditionFamily.COMMUNITY,
});

describe('metricFindQuery for groups', () => {
  beforeEach(() => {
    requests.length = 0;
  });

  it.each`
    objectType        | groupType
    ${'hostgroup'}    | ${'host'}
    ${'servicegroup'} | ${'service'}
  `('lists $objectType with the allgroups autocompleter', async ({ objectType, groupType }) => {
    const result = await backend.metricFindQuery({ objectType, filter: { site: 'site1' } } as MetricFindQuery);

    expect(result).toEqual([
      { text: 'Linux servers', value: 'linux', expandable: false },
      { text: 'Windows servers', value: 'windows', expandable: false },
    ]);
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('POST');
    expect(requests[0].url).toBe('/api/datasources/proxy/uid/abc/rest/check_mk/api/1.0/objects/autocomplete/allgroups');
    expect(requests[0].data).toEqual({
      value: '',
      parameters: { group_type: groupType, strict: true, context: { siteopt: { site: 'site1' } } },
    });
  });

  it('only sends the site filter, even if other filters remain in the query', async () => {
    await backend.metricFindQuery({
      objectType: 'hostgroup',
      filter: { host_name: 'host1', service: 'CPU load', host_in_group: { value: 'linux', negated: false } },
    } as MetricFindQuery);

    expect(requests[0].data.parameters.context).toEqual({});
  });

  it('replaces variables in the site filter', async () => {
    await backend.metricFindQuery({ objectType: 'hostgroup', filter: { site: '$site' } } as MetricFindQuery);

    expect(requests[0].data.parameters.context).toEqual({ siteopt: { site: 'site_from_variable' } });
  });
});
