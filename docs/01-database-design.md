# Thiết kế cơ sở dữ liệu

Đề tài 2: Real-time Chat & Video Call.

## 1. Lưu ở đâu

| Nơi lưu | Dữ liệu |
|---|---|
| MongoDB | users, friendships, conversations, messages |
| Redis | cache hồ sơ và danh sách bạn, trạng thái online, Pub/Sub |
| Volume `uploads/` | nội dung ảnh và file (MongoDB chỉ lưu đường dẫn) |
| Không lưu | "đang soạn tin", dữ liệu gọi video (offer, answer, ICE) |

MongoDB được dùng cho cả user lẫn tin nhắn: đề cho phép, và nhóm chỉ phải vận hành một CSDL.

## 2. Sơ đồ quan hệ

```mermaid
erDiagram
    USERS ||--o{ FRIENDSHIPS : "gui loi moi"
    USERS ||--o{ FRIENDSHIPS : "nhan loi moi"
    USERS }o--o{ CONVERSATIONS : "la thanh vien"
    USERS ||--o{ CONVERSATIONS : "truong nhom"
    CONVERSATIONS ||--o{ MESSAGES : "chua"
    USERS ||--o{ MESSAGES : "gui"
    USERS }o--o{ MESSAGES : "da xem"

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string avatarUrl
        date lastSeenAt
    }
    FRIENDSHIPS {
        ObjectId _id PK
        ObjectId requesterId FK
        ObjectId recipientId FK
        string pairKey UK
        string status
    }
    CONVERSATIONS {
        ObjectId _id PK
        string type
        string name
        array members FK
        ObjectId adminId FK
        string directKey UK
        object lastMessage
        date lastMessageAt
    }
    MESSAGES {
        ObjectId _id PK
        ObjectId conversationId FK
        ObjectId senderId FK
        string type
        string content
        string fileUrl
        array seenBy FK
        string clientId
    }
```

## 3. Chi tiết collection

Cả 4 collection đều có `_id`, `createdAt`, `updatedAt` do MongoDB/Mongoose tạo.

### 3.1 users

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| name | String | có | tối đa 50 ký tự |
| email | String | có | chữ thường, không trùng |
| passwordHash | String | có | bcrypt, mặc định không trả ra |
| avatarUrl | String | không | |
| lastSeenAt | Date | không | cập nhật khi offline |

Index: `{email:1}` unique (đăng nhập), `{name:1}` (tìm theo tên).

### 3.2 friendships

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| requesterId | ObjectId → users | có | người gửi |
| recipientId | ObjectId → users | có | người nhận |
| pairKey | String | tự sinh | 2 id sắp xếp rồi nối, unique |
| status | String | có | `pending`, `accepted` |

Từ chối, huỷ lời mời, huỷ kết bạn: xoá bản ghi, để sau này gửi lại được.
Index: `{pairKey:1}` unique, `{recipientId:1,status:1}`, `{requesterId:1,status:1}`.

### 3.3 conversations

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| type | String | có | `direct`, `group` |
| name | String | với group | |
| avatarUrl | String | không | |
| members | [ObjectId → users] | có | direct đúng 2 người |
| adminId | ObjectId → users | với group | trưởng nhóm |
| directKey | String | tự sinh | chỉ direct, unique |
| lastMessage | Object | không | bản tóm tắt để vẽ danh sách chat |
| lastMessageAt | Date | có | sắp xếp danh sách chat |

Index: `{members:1,lastMessageAt:-1}`, `{directKey:1}` unique một phần.

### 3.4 messages (message log)

| Trường | Kiểu | Bắt buộc | Ghi chú |
|---|---|---|---|
| conversationId | ObjectId → conversations | có | |
| senderId | ObjectId → users | có | |
| type | String | có | `text`, `image`, `file` |
| content | String | với text | chứa được Markdown, tối đa 5000 |
| fileUrl | String | với image, file | |
| fileName, mimeType, size | String, String, Number | không | hiển thị file đính kèm |
| seenBy | [ObjectId → users] | không | người đã xem (trừ người gửi) |
| clientId | String | không | chống lưu trùng khi gửi lại |

Markdown không tách thành `type` riêng vì mọi tin `text` đều được render Markdown.
Index: `{conversationId:1,createdAt:-1,_id:-1}`, `{senderId:1,clientId:1}` unique một phần.

## 4. Quyết định thiết kế

- **Tách messages khỏi conversations:** mảng tin nhắn trong một document sẽ phình mãi và chạm giới hạn 16MB.
- **Phân trang bằng cursor:** lấy tin cũ hơn tin cuối đã tải, không dùng `skip` vì càng lùi sâu càng chậm. `_id` phân biệt 2 tin cùng thời điểm.
- **lastMessage lưu lặp:** đổi lại danh sách chat không phải truy vấn messages cho từng cuộc.
- **Đã gửi / Đã xem:** tin đã lưu vào DB là "Đã gửi"; `seenBy` có người khác là "Đã xem". Dùng `$addToSet` để không trùng.

## 5. Redis

| Key | Nội dung | Xoá khi |
|---|---|---|
| `profile:<userId>` | hồ sơ công khai, có TTL | sửa hồ sơ |
| `friends:<userId>` | danh sách bạn, có TTL | thay đổi quan hệ (xoá cả 2 bên); khi bạn sửa hồ sơ |
| `online:<userId>` | tập socket đang mở, có TTL và gia hạn định kỳ | hết socket |

Redis Adapter của Socket.io tự tạo kênh Pub/Sub. "Đang soạn tin" chỉ phát qua socket, không lưu.

## 6. Đối chiếu với đề bài

| Chức năng | Dữ liệu dùng |
|---|---|
| Đăng ký, đăng nhập JWT | users (token không lưu trong DB) |
| Tìm bạn, mời, chấp nhận | users, friendships |
| Chat 1-1, lịch sử | conversations, messages |
| Đã gửi, đã xem | messages.seenBy |
| Tạo nhóm, thêm, xoá, rời | conversations.members, adminId |
| Giải tán nhóm | xoá conversation và messages của nó (kiểm tra adminId) |
| Gửi ảnh, file | messages + volume uploads |
| Online, đang soạn tin | Redis, users.lastSeenAt |
| Gọi video | không lưu; kiểm tra friendships trước khi cho gọi |

## 7. Quy tắc server phải tự kiểm tra

- Chỉ thành viên mới được đọc và gửi tin trong cuộc trò chuyện.
- Chỉ `adminId` được xoá thành viên, giải tán nhóm.
- Trưởng nhóm muốn rời phải giải tán hoặc chuyển quyền trước.
- Chỉ người nhận được chấp nhận lời mời.
- `findOneAndUpdate` không chạy hook `validate`, nên phải kiểm tra trước khi cập nhật.
