# MINI AQW ONLINE — Backend JSON

Backend นี้ใช้ Node.js รุ่น 18 ขึ้นไป และฐานข้อมูลจำลองแบบไฟล์ JSON โดยไม่ต้องติดตั้ง MongoDB หรือแพ็กเกจเพิ่มเติม

## โครงสร้างไฟล์

```text
backend/
  server.js       # API และ Static Server
  package.json
  data/db.json    # ฐานข้อมูล JSON จะถูกสร้างอัตโนมัติ
index.html        # หน้าเกมที่เชื่อมต่อ API
```

## วิธีรันบนเครื่องตัวเอง

1. ติดตั้ง Node.js รุ่น 18 ขึ้นไป
2. วางโฟลเดอร์ `backend` ไว้โฟลเดอร์เดียวกับ `index.html`
3. เปิด Terminal ในโฟลเดอร์ `backend`
4. รันคำสั่ง:

```bash
node server.js
```

หรือใช้ npm:

```bash
npm start
```

ถ้าสำเร็จจะเห็น:

```text
MINI AQW Backend listening on http://localhost:8787
```

จากนั้นเปิดเกมผ่าน URL นี้เท่านั้น:

```text
http://localhost:8787/
```

ไม่ควรดับเบิลคลิกเปิด `index.html` เป็น `file://` เมื่อใช้ Backend แม้โค้ดจะมี fallback URL ให้ก็ตาม

## วิธีทดสอบ Register/Login บนเครื่องตัวเอง

### ทดสอบผ่านหน้าเกม

1. เปิด `http://localhost:8787/`
2. กด `สมัครสมาชิก`
3. กรอก USER ความยาว 3-18 ตัว โดยใช้ a-z, 0-9, `_` หรือ `-`
4. กรอก PASS อย่างน้อย 8 ตัว และยืนยัน PASS ให้ตรงกัน
5. กดสร้างบัญชี
6. ไปหน้า Login แล้วเข้าสู่ระบบ
7. ตั้งชื่อตัวละคร เลือกเพศ และเลือกอาชีพ
8. เริ่มเกม แล้วตรวจว่าเงินเริ่มต้น 10,000 Gold
9. รีเฟรชหรือ Login ใหม่เพื่อตรวจว่า Save/Load กลับมาได้

### ทดสอบ API ด้วย curl

```bash
curl http://localhost:8787/health
curl -X POST http://localhost:8787/api/register \
  -H 'Content-Type: application/json' \
  -d '{"user":"player01","pass":"StrongPass123"}'

curl -X POST http://localhost:8787/api/login \
  -H 'Content-Type: application/json' \
  -d '{"user":"player01","pass":"StrongPass123"}'
```

คำตอบ Login จะมี `token` ให้นำไปใช้กับ `/api/profile`, `/api/save` และ `/api/load` ผ่าน Header:

```text
Authorization: Bearer TOKEN ที่ได้จาก Login
```

## API ที่มีให้ใช้

- `GET /health`
- `POST /api/register`
- `POST /api/login`
- `GET /api/me`
- `POST /api/profile`
- `POST /api/save`
- `GET /api/load`

## ฐานข้อมูล

ข้อมูลจะถูกเก็บไว้ที่ `backend/data/db.json` โดยรหัสผ่านจะไม่ถูกเก็บเป็นข้อความธรรมดา แต่ใช้ `scrypt` hash พร้อม salt

ระบบนี้เหมาะสำหรับการทดสอบและเล่นในเครื่อง/เซิร์ฟเวอร์ขนาดเล็กก่อน หากจะเปิดให้ผู้เล่นจำนวนมากควรย้ายไป MongoDB/PostgreSQL, ใช้ HTTPS, เพิ่ม rate limit, session store, validation และระบบสำรองข้อมูล
