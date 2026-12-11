// A made-up Workona export, in the shape of the real thing.
export function workonaExport(page = (name) => `https://example.com/${name}`) {
  const tab = (name) => ({ title: `Tab ${name}`, url: page(name) });
  const res = (name, description) => ({ title: `Res ${name}`, url: page(name), ...(description === undefined ? {} : { description }) });
  return {
    User: { name: "Someone Private", email: "private@example.org", id: "u1" },
    Workspaces: [
      {
        title: "Personal",
        workspaces: [
          {
            title: "🏠 House",
            color: "blue",
            tabs: [tab("h1"), tab("h2"), tab("h1"), { title: "Extension page", url: "chrome-extension://abc/page.html" }],
            resources: [
              { title: "Resources", resources: [] },
              { title: "Suppliers", resources: [res("s1", "the good one"), res("s2", ""), res("s1")] },
              { title: "Manuals", resources: [res("m1")] },
            ],
            notes: [{ title: "a note" }],
            tasks: [{ title: "a task" }],
          },
          { title: "Home", color: "red", tabs: [tab("dup")], resources: [], notes: [], tasks: [] },
        ],
      },
      {
        title: "Work",
        workspaces: [{ title: "Toolbox", color: "green", tabs: [], resources: [{ title: "Resources", resources: [res("t1"), res("t2")] }], notes: [], tasks: [] }],
      },
    ],
    "Archived Workspaces": [
      { title: "Old trip", tabs: [tab("o1")], resources: [{ title: "Bookings", resources: [res("b1")] }], notes: [], tasks: [] },
      { title: "Empty one", tabs: [], resources: [], notes: [], tasks: [] },
    ],
    "My Tasks": { tasks: [] },
  };
}
