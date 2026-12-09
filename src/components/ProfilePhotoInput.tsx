"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import UploadZone, { uploadForm, useFileUpload } from "./UploadZone";

export default function ProfilePhotoInput({ initial }: { initial?: string | null }) {
  const router = useRouter();
  const [avatar, setAvatar] = useState(initial);
  const upload = useFileUpload();

  function uploadPhoto(files: File[]) {
    void upload.run(files, (file, progress) => {
      const body = new FormData();
      body.set("photo", file);
      return uploadForm<{ avatar: string }>("/api/account/profielfoto", body, progress);
    }, ([saved]) => {
      setAvatar(saved.avatar);
      router.refresh();
    });
  }

  return <section className="ddp-card mb-6">
    <h2 className="mb-3 text-lg">Jullie profielfoto</h2>
    {avatar && <img className="mb-3 size-16 rounded-full object-cover" src={avatar} alt="Jullie profielfoto" />}
    <UploadZone accept="image/jpeg,image/png,image/webp" label="Profielfoto kiezen" multiple={false}
      maxMB={8} onFiles={uploadPhoto} state={upload.state} />
  </section>;
}
