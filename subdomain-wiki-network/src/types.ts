export interface Wiki {
  id: string; // The subdomain/slug, e.g. "gaming"
  ownerId: string;
  ownerEmail: string;
  title: string;
  description: string;
  createdAt: number; // ms timestamp
}

export interface Page {
  id: string; // The slug, e.g. "home", "getting-started"
  wikiId: string;
  title: string;
  content: string;
  lastEditedBy: string;
  createdAt: number;
  updatedAt: number;
}
