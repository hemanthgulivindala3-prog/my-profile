import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';

describe('AssayQC Workbench', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders loading state then loads assay plate queue and detail view', async () => {
    render(<App />);

    expect(
      screen.getByRole('status', { name: /loading assay runs/i })
    ).toBeInTheDocument();

    expect(
      (await screen.findAllByText('IL-6 Cytokine Sandwich ELISA (Serum)')).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('96-Well Microplate Map')).toBeInTheDocument();
  });

  it('supports search filtering, empty state, and one-click filter reset', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findAllByText('IL-6 Cytokine Sandwich ELISA (Serum)');

    const searchInput = screen.getByLabelText(/search plate barcode/i);
    await user.type(searchInput, 'NONEXISTENT-9999');

    expect(
      screen.getByText(/no matching assay plate runs/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear all filters/i }));

    expect(
      screen.getByText('GLP-1 Agonist PK LC-MS/MS Bioanalysis')
    ).toBeInTheDocument();
  });

  it('excludes an outlier well to recalculate Z-prime and allows approving the batch', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findAllByText('IL-6 Cytokine Sandwich ELISA (Serum)');

    // Select PLT-2026-0418 explicitly from the queue
    const queueSection = screen.getByRole('region', {
      name: /assay plate runs queue/i,
    });
    const il6Btn = within(queueSection).getByRole('button', {
      name: /PLT-2026-0418/i,
    });
    await user.click(il6Btn);

    const detailSection = screen.getByRole('region', {
      name: /assay detail for PLT-2026-0418/i,
    });

    // Click well A2 in the 96-well plate grid
    const wellA2 = within(detailSection).getByRole('gridcell', {
      name: /well A2,/i,
    });
    await user.click(wellA2);

    const excludeBtn = within(detailSection).getByRole('button', {
      name: /exclude well A2/i,
    });
    await user.click(excludeBtn);

    // Active wells should update to 95/96 and audit log should record the exclusion
    expect(within(detailSection).getByText('95/96')).toBeInTheDocument();
    expect(
      within(detailSection).getByText(/excluded well A2 from plate QC metrics/i)
    ).toBeInTheDocument();

    // Approve & Release the batch
    const approveBtn = within(detailSection).getByRole('button', {
      name: /approve & release batch/i,
    });
    await user.click(approveBtn);

    expect(
      within(detailSection).getByText(/approved & released to lims/i)
    ).toBeInTheDocument();
  });

  it('displays error state when LIMS Feed is set to error and recovers on retry', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findAllByText('IL-6 Cytokine Sandwich ELISA (Serum)');

    const modeSelect = screen.getByLabelText(/lims feed/i);
    await user.selectOptions(modeSelect, 'error');

    const alert = await screen.findByRole('alert');
    expect(
      within(alert).getByText(/LIMS Telemetry Synchronization Failed/i)
    ).toBeInTheDocument();

    await user.click(
      within(alert).getByRole('button', { name: /retry synchronization/i })
    );

    expect(
      (await screen.findAllByText('IL-6 Cytokine Sandwich ELISA (Serum)')).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('supports flagging a run for rerun with root cause and grouping the queue', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findAllByText('IL-6 Cytokine Sandwich ELISA (Serum)');

    // Group queue by Assay Method
    await user.selectOptions(screen.getByLabelText(/group by/i), 'method');
    const queueSection = screen.getByRole('region', {
      name: /assay plate runs queue/i,
    });
    expect(
      within(queueSection).getByRole('heading', { name: 'ELISA' })
    ).toBeInTheDocument();

    // Flag selected run for rerun with a specific root cause
    const detailSection = screen.getByRole('region', {
      name: /assay detail for/i,
    });
    await user.click(
      within(detailSection).getByRole('button', { name: /flag for rerun/i })
    );
    await user.selectOptions(
      within(detailSection).getByLabelText(/select rerun root cause/i),
      'Edge Effect'
    );
    await user.click(
      within(detailSection).getByRole('button', { name: /confirm rerun flag/i })
    );

    expect(
      within(detailSection).getByText(/current rerun reason: edge effect/i)
    ).toBeInTheDocument();
  });
});
