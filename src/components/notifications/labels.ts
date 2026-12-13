export type NotificationsLabels = {
  title: string;
  open: string;
  openUnreadOne: string;
  // Com `{count}`, preenchido no cliente (a contagem muda sem recarregar).
  openUnreadMany: string;
  close: string;
  markAll: string;
  viewAll: string;
  empty: string;
  emptyHint: string;
  loading: string;
  error: string;
  retry: string;
  loadMore: string;
  unread: string;
  markAllFailed: string;
  request: {
    accept: string;
    decline: string;
    acceptAria: string;
    declineAria: string;
    accepted: string;
    declined: string;
    failed: string;
  };
};
