import { act, render, screen } from '@testing-library/react';
import * as React from 'react';
import selectEvent from 'react-select-event';

import { DataSource } from '../../../src/DataSource';
import { MetricFindQuery } from '../../../src/RequestSpec';
import { VariableQueryEditor } from '../../../src/ui/VariableQueryEditor';

jest.mock('@grafana/runtime', () => ({
  ...(jest.requireActual('@grafana/runtime') as unknown as object),
  getTemplateSrv: () => ({ getVariables: () => [], replace: (value: string) => value }),
}));

beforeAll(() => {
  window.IntersectionObserver = jest.fn(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
    takeRecords: jest.fn(),
    root: null,
    rootMargin: '',
    thresholds: [],
  }));
});

const mockDatasource = {
  contextAutocomplete: jest.fn(async () => []),
} as unknown as DataSource;

const addFilterOptions = async (): Promise<string[]> => {
  const input = screen.getByLabelText('Filter');
  await act(async () => {
    await selectEvent.openMenu(input);
  });
  return screen.queryAllByRole('option').map((option) => option.textContent ?? '');
};

describe('VariableQueryEditor', () => {
  const onChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each`
    label              | objectType
    ${'Host group'}    | ${'hostgroup'}
    ${'Service group'} | ${'servicegroup'}
  `('offers $label as object type', async ({ label, objectType }) => {
    const query: MetricFindQuery = { objectType: 'host', filter: { host_name: 'host1' } };
    const { container } = render(<VariableQueryEditor datasource={mockDatasource} query={query} onChange={onChange} />);

    // the "Object type to query" label is not linked to the select, so look it up by id
    const input = container.querySelector<HTMLInputElement>('#object_type')!;
    await act(async () => {
      await selectEvent.openMenu(input);
    });
    await act(async () => {
      await selectEvent.select(input, label, { container: document.body });
    });

    // filters that are already set are kept when switching the object type
    expect(onChange).toHaveBeenLastCalledWith({ objectType, filter: { host_name: 'host1' } }, expect.any(String));
  });

  it.each(['hostgroup', 'servicegroup'] as const)('only allows the site filter for %s', async (objectType) => {
    render(<VariableQueryEditor datasource={mockDatasource} query={{ objectType, filter: {} }} onChange={onChange} />);

    expect(await addFilterOptions()).toEqual(['Site']);
  });
});
