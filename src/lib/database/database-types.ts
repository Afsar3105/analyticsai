
export interface DatabaseColumn {
    name: string;
    dataType: string;
    nullable: boolean;
    defaultValue: string | null;
    isPrimaryKey: boolean;
  }
  
  export interface DatabaseRelationship {
    columnName: string;
    referencedTable: string;
    referencedColumn: string;
  }
  
  export interface DatabaseTable {
    tableName: string;
    columns: DatabaseColumn[];
    relationships: DatabaseRelationship[];
  }
  
  export interface DatabaseSchema {
    databaseName: string;
    tables: DatabaseTable[];
  }
  