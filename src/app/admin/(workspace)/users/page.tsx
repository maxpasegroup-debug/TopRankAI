import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { saveMember, removeMember } from "@/server/actions/admin-ops";
import { OpsAction } from "@/components/platform/admin/OpsAction";
import { MemberDialog } from "@/components/platform/admin/MemberDialog";
import { Pager, pageNumber } from "@/components/platform/admin/Reports";
import { planForSubscription } from "@/shared/plans";
import { dayLabel } from "@/server/admin/reporting";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; p?: string }>;
}) {
  const admin = await requireRole(["PLATFORM_ADMIN"]),
    params = await searchParams,
    q = (params.q ?? "").trim().slice(0, 160),
    page = pageNumber(params.p);
  const where = {
    status: { not: "DELETED" as const },
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip: (page - 1) * 25,
      take: 25,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        lastActiveAt: true,
        subscription: { select: { status: true, plan: true, endsAt: true } },
      },
    }),
  ]);
  return (
    <div className="ops">
      <header>
        <div>
          <h1>Users</h1>
          <p>
            {total} {q ? "matching " : ""}accounts
          </p>
        </div>
        <MemberDialog label="Create user">
          <OpsAction action={saveMember}>
            <input type="hidden" name="id" value="" />
            <input type="hidden" name="status" value="ACTIVE" />
            <label>
              Name
              <input name="name" required maxLength={100} />
            </label>
            <label>
              Email
              <input type="email" name="email" required />
            </label>
            <button className="tp-btn">Create learner</button>
          </OpsAction>
        </MemberDialog>
      </header>
      <section className="ops-card">
        <form className="ops-search" action="/admin/users">
          <input
            type="search"
            name="q"
            aria-label="Search users"
            defaultValue={q}
            placeholder="Search name or email"
          />
          <button className="tp-btn tp-btn-soft">Search</button>
        </form>
        <div className="ops-table">
          <table>
            <thead>
              <tr>
                {["User", "Role", "Status", "Subscription", "Joined", ""].map(
                  (x, i) => (
                    <th key={i}>{x}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    <b>{u.name}</b>
                    <small>{u.email}</small>
                  </td>
                  <td>
                    {u.role === "PLATFORM_ADMIN"
                      ? "Administrator"
                      : u.role.toLowerCase()}
                  </td>
                  <td>{u.status.toLowerCase()}</td>
                  <td>{planForSubscription(u.subscription).name}</td>
                  <td>{dayLabel(u.createdAt)}</td>
                  <td>
                    <MemberDialog label="Manage" title={u.name}>
                      <OpsAction action={saveMember}>
                        <input type="hidden" name="id" value={u.id} />
                        <label>
                          Name
                          <input name="name" defaultValue={u.name} required />
                        </label>
                        <label>
                          Email
                          <input
                            type="email"
                            name="email"
                            defaultValue={u.email}
                            readOnly={u.role === "PLATFORM_ADMIN"}
                            required
                          />
                        </label>
                        <label>
                          Status
                          <select name="status" defaultValue={u.status}>
                            {(u.role === "PLATFORM_ADMIN"
                              ? [u.status]
                              : ["ACTIVE", "SUSPENDED", "INVITED"]
                            ).map((s) => (
                              <option key={s}>{s}</option>
                            ))}
                          </select>
                        </label>
                        <button className="tp-btn">Save changes</button>
                      </OpsAction>
                      {u.id !== admin.id && u.role !== "PLATFORM_ADMIN" && (
                        <details>
                          <summary>Delete account</summary>
                          <OpsAction action={removeMember}>
                            <input type="hidden" name="id" value={u.id} />
                            <label>
                              Type {u.email} to remove access
                              <input name="confirm" type="email" required />
                            </label>
                            <button className="tp-btn tp-btn-ghost">
                              Confirm deletion
                            </button>
                          </OpsAction>
                        </details>
                      )}
                    </MemberDialog>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p>No users match this search.</p>}
        <Pager
          page={page}
          size={25}
          count={total}
          href={(n) => "/admin/users?q=" + encodeURIComponent(q) + "&p=" + n}
        />
      </section>
    </div>
  );
}
