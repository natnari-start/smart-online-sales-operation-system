export const project = 'https://dqqndugyztzgminjirfq.supabase.co';
export const publishableKey = 'sb_publishable_iw7G2gFk_G7T_j1GhV4WKQ_EAGbWtxF';

export function demoClient(fetcher = fetch) {
  async function request(path, {token, data, upsert} = {}) {
    const headers = {apikey: publishableKey, 'Content-Type': 'application/json'};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (upsert) headers.Prefer = 'resolution=merge-duplicates,return=representation';
    const response = await fetcher(project + path, {
      method: 'POST', headers, body: JSON.stringify(data)
    });
    if (!response.ok) {
      if (response.status === 401) throw new Error('เข้าสู่ระบบไม่สำเร็จหรือเซสชันหมดอายุ กรุณาตรวจข้อมูลและเข้าสู่ระบบใหม่');
      if (response.status === 403) throw new Error('บัญชีนี้ไม่มีสิทธิ์บันทึกผลทดสอบ');
      throw new Error('ดำเนินการไม่สำเร็จ (' + response.status + ') กรุณาลองใหม่');
    }
    return response.json();
  }

  return {
    async signIn(email, password) {
      const result = await request('/auth/v1/token?grant_type=password', {data:{email,password}});
      return {token:result.access_token, userId:result.user.id};
    },
    async save(session) {
      const [row] = await request('/rest/v1/shopify_demo_imports?on_conflict=user_id', {
        token:session.token, data:{user_id:session.userId}, upsert:true
      });
      return row;
    }
  };
}
