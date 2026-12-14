declare module 'meilisearch' {
  export class Meilisearch {
    constructor(config: { host: string; apiKey?: string });
    tasks: {
      waitForTask(taskUid: number | string): Promise<any>;
    };
    isHealthy(): Promise<boolean>;
    getIndex(uid: string): Promise<any>;
    index(uid: string): any;
    createIndex(uid: string, options?: { primaryKey?: string }): Promise<any>;
    getKeys(): Promise<{ results: any[] }>;
    createKey(options: any): Promise<any>;
  }

  export class Index {
    updateSettings(settings: any): Promise<any>;
    addDocuments(documents: any[], options?: any): Promise<any>;
    deleteDocument(documentId: string | number): Promise<any>;
    search(query: string, options?: any): Promise<any>;
  }

  export interface Key {
    name?: string;
    key: string;
    actions: string[];
    indexes: string[];
    expiresAt: string | null;
  }
}
