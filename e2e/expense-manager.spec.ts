import { expect, test } from '@playwright/test';

test.describe('Expense Manager E2E', () => {
  test('persists custom conditional fields and manual expenses across page reload', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Go to Form Builder and add a conditional "Hotel Name" field
    await page.getByRole('button', { name: /Form Builder/i }).click();
    await page.getByRole('button', { name: '+ Add Field' }).click();
    await page.getByLabel(/Field Label/i).fill('Hotel Name');
    await page.getByLabel(/Required when visible/i).check();
    await page.getByLabel(/Only show this field when a condition is met/i).check();
    await page.getByLabel(/^Value$/i).fill('Travel');
    await page.getByRole('button', { name: 'Add Field', exact: true }).click();

    await expect(page.getByText('Hotel Name')).toBeVisible();

    // 2. Switch back to Expenses & Table, verify conditional visibility & submit
    await page.getByRole('button', { name: /Expenses & Table/i }).click();
    await expect(page.getByLabel(/Hotel Name/i)).toBeHidden();

    await page.getByLabel(/Title/i).fill('Tokyo Stay');
    await page.getByLabel(/Amount/i).fill('240.00');
    await page.getByLabel(/Category/i).selectOption('Travel');
    await expect(page.getByLabel(/Hotel Name/i)).toBeVisible();
    await page.getByLabel(/Hotel Name/i).fill('Park Hyatt');

    await page.getByRole('button', { name: 'Add Expense' }).click();
    await expect(page.getByRole('gridcell', { name: 'Tokyo Stay' })).toBeVisible();

    // Verify switching tabs preserves unsaved draft form input
    await page.getByLabel(/Title/i).fill('Draft Expense');
    await page.getByRole('button', { name: /Balances & Settle/i }).click();
    await page.getByRole('button', { name: /Expenses & Table/i }).click();
    await expect(page.getByLabel(/Title/i)).toHaveValue('Draft Expense');

    // 3. Reload the page and verify persistence
    await page.reload();
    await expect(page.getByRole('gridcell', { name: 'Tokyo Stay' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /Hotel Name/i })).toBeVisible();
  });

  test('loads 10,000 sample expenses, filters, sorts, scrolls, and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: 'Load 10,000 Sample' }).click();
    await expect(page.getByText(/Showing 10,000 of 10,000 expenses/i)).toBeVisible({
      timeout: 15000,
    });

    // Verify virtual scrolling keeps DOM row count small
    const mountedRows = await page.getByRole('row').count();
    expect(mountedRows).toBeLessThan(45);

    // Search & sort
    await page.getByLabel('Search expenses').fill('Hotel Stay');
    await expect(page.getByText(/Showing .* of 10,000 expenses/i)).toBeVisible();

    await page.getByRole('columnheader', { name: /Amount/i }).click();
    await expect(page.getByRole('columnheader', { name: /Amount/i })).toHaveAttribute(
      'aria-sort',
      'ascending'
    );

    // Clear search and reload
    await page.getByLabel('Clear search').click();
    await page.reload();
    await expect(page.getByText(/Showing 10,000 of 10,000 expenses/i)).toBeVisible({
      timeout: 10000,
    });
  });

  test('switches workspace currency and persists across reload', async ({ page }) => {
    await page.goto('/');

    await page.getByLabel('Workspace currency').selectOption('EUR');
    await expect(page.getByLabel(/Amount \(€\)/i)).toBeVisible();

    await page.getByLabel(/Title/i).fill('Paris Metro');
    await page.getByLabel(/Amount \(€\)/i).fill('12.50');
    await page.getByRole('button', { name: 'Add Expense' }).click();

    await expect(page.getByRole('gridcell', { name: /€12\.50/ })).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Workspace currency')).toHaveValue('EUR');
    await expect(page.getByRole('gridcell', { name: /€12\.50/ })).toBeVisible();
  });

  test('edits, deletes, and exports expenses to CSV', async ({ page }) => {
    await page.goto('/');

    // Add an expense
    await page.getByLabel(/Title/i).fill('=Formula Lunch');
    await page.getByLabel(/Amount/i).fill('45.00');
    await page.getByRole('button', { name: 'Add Expense' }).click();
    await expect(page.getByRole('gridcell', { name: '=Formula Lunch' })).toBeVisible();

    // Edit via Detail Modal
    await page.getByRole('gridcell', { name: '=Formula Lunch' }).click();
    await page.getByRole('button', { name: 'Edit' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/Title/i).fill('Updated Lunch');
    await dialog.getByLabel(/Amount/i).fill('60.00');
    await page.getByRole('button', { name: 'Save Changes' }).click();

    await expect(page.getByRole('gridcell', { name: 'Updated Lunch' })).toBeVisible();
    await expect(page.getByRole('gridcell', { name: '$60.00' })).toBeVisible();

    // Verify edit persists on reload
    await page.reload();
    await expect(page.getByRole('gridcell', { name: 'Updated Lunch' })).toBeVisible();

    // Export CSV
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export CSV' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^expenses-\d{4}-\d{2}-\d{2}\.csv$/);

    // Delete single row
    await page.getByRole('gridcell', { name: 'Updated Lunch' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Confirm Delete' }).click();
    await expect(page.getByRole('gridcell', { name: 'Updated Lunch' })).toHaveCount(0);

    await page.reload();
    await expect(page.getByText('No expenses yet')).toBeVisible();
  });

  test('supports mobile viewport layout without horizontal page overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const toggleBtn = page.getByRole('button', { name: /Hide Add Expense Form/i });
    await expect(toggleBtn).toBeVisible();
    await toggleBtn.click();
    await expect(page.getByRole('button', { name: /\+ Add New Expense/i })).toBeVisible();

    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(docOverflow).toBe(false);
  });
});
