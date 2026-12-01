export interface User {
  _id: string;
  email: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Credentials {
  email: string;
  password: string;
  name?: string;
}
