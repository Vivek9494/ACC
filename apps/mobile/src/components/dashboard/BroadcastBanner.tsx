import { BroadcastDisplayStatus, type ActiveBroadcast } from '@acc/types';
import { useState } from 'react';

import { AnnouncementCard } from '../ui/AnnouncementCard';
import { BroadcastImageViewerModal } from './BroadcastImageViewerModal';

export interface BroadcastBannerProps {
  broadcast: ActiveBroadcast;
}

function hasBroadcastImage(broadcast: ActiveBroadcast): boolean {
  return broadcast.imageUrl != null && broadcast.imageUrl.trim().length > 0;
}

/** Top-of-dashboard broadcast card — image and/or text; no per-user dismiss. */
export function BroadcastBanner({ broadcast }: BroadcastBannerProps): React.ReactElement {
  const [viewerOpen, setViewerOpen] = useState(false);
  const hasImage = hasBroadcastImage(broadcast);
  const imageUrl = broadcast.imageUrl?.trim() ?? '';

  return (
    <>
      <AnnouncementCard
        title="Announcement"
        text={broadcast.text}
        imageUrl={broadcast.imageUrl}
        status={BroadcastDisplayStatus.Active}
        onImagePress={hasImage ? () => setViewerOpen(true) : undefined}
      />

      {hasImage ? (
        <BroadcastImageViewerModal
          visible={viewerOpen}
          imageUrl={imageUrl}
          onClose={() => setViewerOpen(false)}
        />
      ) : null}
    </>
  );
}
