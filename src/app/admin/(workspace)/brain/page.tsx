import { AudioPlayer } from "@/components/platform/AudioPlayer";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { AudioUpload } from "@/components/platform/admin/AudioUpload";
import { publishRecording } from "@/server/actions/admin-ops";
import { OpsAction } from "@/components/platform/admin/OpsAction";
export default async function Page() {
  await requireRole(["PLATFORM_ADMIN"]);
  const rows = await prisma.studioRecording.findMany({
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="ops">
      <header>
        <h1>Brain Studio</h1>
        <p>Publish recordings to the student audio library.</p>
      </header>
      <div className="ops-columns">
        <section className="ops-card">
          <h2>Upload a recording</h2>
          <AudioUpload />
        </section>
        <section className="ops-card">
          <h2>
            Recordings <small>{rows.length}</small>
          </h2>
          {!rows.length && <p>Your first upload will appear here.</p>}
          {rows.map((r) => (
            <article className="ops-entry" key={r.id}>
              {r.thumbnailUrl && <img className="ops-cover" alt="" src={r.thumbnailUrl} loading="lazy"/>}<strong>{r.title}</strong>
              <p>
                {r.topic} · {r.language} · {r.published ? "Published" : "Draft"}
              </p>
              <AudioPlayer label={r.title} preload="none" src={"/api/brain/audio/" + r.id} />
              <OpsAction action={publishRecording}>
                <input type="hidden" name="id" value={r.id} />
                <input
                  type="hidden"
                  name="publish"
                  value={r.published ? "no" : "yes"}
                />
                <button className="tp-btn tp-btn-ghost">
                  {r.published ? "Unpublish" : "Publish to students"}
                </button>
              </OpsAction>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
