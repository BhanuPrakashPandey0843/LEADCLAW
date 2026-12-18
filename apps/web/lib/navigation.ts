/**
 * Sidebar structure, following the page list in README section 11.
 * An item with href null is planned but not built yet. It is shown as "Soon" and is never
 * linked, so the rail never leads to a dead page. Set href when the page ships.
 */
export interface NavItem {
  readonly label: string;
  readonly href: string | null;
}

export interface NavGroup {
  readonly label: string;
  readonly items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/dashboard" },
      { label: "Searches", href: "/dashboard/searches" },
      { label: "Profile", href: "/dashboard/profile" },
    ],
  },
  {
    label: "Pipeline",
    items: [
      { label: "Discover", href: "/dashboard/discover" },
      { label: "Qualified leads", href: "/dashboard/leads" },
      { label: "Outreach", href: null },
      { label: "CRM pipeline", href: null },
      { label: "Follow-ups", href: null },
      { label: "Analytics", href: null },
    ],
  },
];
