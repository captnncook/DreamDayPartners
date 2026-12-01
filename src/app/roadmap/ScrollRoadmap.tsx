import Image from "next/image";
import { MILESTONES, type Status } from "./milestones";

const statusLabels: Record<Status, string> = {
  done: "Afgerond",
  current: "In uitvoering",
  upcoming: "Gepland",
};

export default function ScrollRoadmap() {
  return (
    <ol className="ddp-roadmap">
      {MILESTONES.map(milestone => (
        <li key={milestone.title} className="ddp-card ddp-roadmap-card" data-status={milestone.status}>
          <div className="ddp-roadmap-image">
            <Image src={milestone.image} alt={milestone.imageAlt} fill style={{ objectFit: "cover" }} sizes="(max-width: 640px) 100vw, 224px" />
          </div>
          <div>
            <p className="ddp-section-label">{milestone.period} · {statusLabels[milestone.status]}</p>
            <h2 className="mt-2">{milestone.title}</h2>
            <p className="mt-3 text-muted">{milestone.description}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
