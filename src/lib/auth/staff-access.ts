export const departments = {
  commercial: "Customer & Commercial",
  sourcing: "Workshop & Sourcing",
  operations: "Project Operations",
  quality: "Quality & Compliance",
  finance: "Finance"
} as const;

export type Department = keyof typeof departments;
export type StaffAccess = { master: boolean; departments: Partial<Record<Department, "staff" | "lead">> };

export function isDepartment(value: string): value is Department {
  return Object.hasOwn(departments, value);
}

export function staffWorkspaceLinks(access: StaffAccess) {
  return [
    ...(access.master || access.departments.commercial ? [{ href: "/admin/commercial", label: departments.commercial }] : []),
    ...(access.master || access.departments.sourcing ? [{ href: "/admin/sourcing", label: departments.sourcing }] : []),
    ...(access.master || access.departments.operations ? [{ href: "/admin/operations", label: departments.operations }] : []),
    ...(access.master || access.departments.quality ? [{ href: "/admin/quality", label: departments.quality }] : []),
    ...(access.master || access.departments.finance ? [{ href: "/admin/finance/workspace", label: departments.finance }] : []),
    ...(access.master ? [{ href: "/admin/dashboard", label: "Master Admin" }] : [])
  ];
}
