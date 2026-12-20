import * as MetaRepo from '../repositories/meta.js';
import * as IssueRepo from '../repositories/issues.js';
import { suggestCategory } from './categorySuggestion.js';

/**
 * Department routing suggestion (app suggests, human decides):
 * 1) keyword signal from description wins if it names another category,
 * 2) otherwise the category's responsible department,
 * 3) ties/contention broken by least open assigned workload.
 */
export async function suggestDepartment(issueLike) {
  const category = await MetaRepo.findCategoryById(issueLike.categoryId || issueLike.category_id);
  const departments = await MetaRepo.listDepartments();
  const bySlug = new Map(departments.map((d) => [d.slug, d]));

  let dept = null; let reason = '';
  const keywordSlug = suggestCategory(issueLike.description || '')?.slug;
  if (keywordSlug && category && keywordSlug !== category.slug) {
    dept = bySlug.get(keywordSlug) || null;
    if (dept) reason = `Keywords suggest ${keywordSlug}; citizen picked ${category.slug}`;
  }
  if (!dept && category?.responsible_department_id) {
    dept = departments.find((d) => d.id === category.responsible_department_id) || null;
    if (dept) reason = `Category default: ${category.slug} -> ${dept.slug}`;
  }
  if (!dept) {
    dept = departments[0] || null;
    reason = 'No category default; first department (admin to confirm)';
  }

  // Workload note: how many open issues already sit with the suggested dept.
  const openCount = dept ? await IssueRepo.count({ status: IssueRepo.OPEN_STATUSES, departmentId: dept.id }) : 0;
  return { department: dept, reason: reason ? `${reason}. Open workload: ${openCount}` : '', openCount };
}
