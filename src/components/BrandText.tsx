import { Fragment } from "react";

/** Keeps the wordmark consistent in headings, running text and translated copy. */
export default function BrandText({ children = "DreamDay Platform" }: { children?: string }) {
  return children.split(/(DreamDay Platform)/g).map((part, index) => part === "DreamDay Platform"
    ? <Fragment key={index}>DreamDay <span className="ddp-brand-platform">Platform</span></Fragment>
    : part);
}
