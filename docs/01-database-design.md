# Thiết kế cơ sở dữ liệu

Đề tài 2: Real-time Chat & Video Call.

## 1. Lưu ở đâu

| Nơi lưu | Dữ liệu |
|---|---|
| MongoDB | users, friendships, conversations, messages, calls (làm sau) |
| Redis | cache hồ sơ và danh sách bạn, trạng thái online, Pub/Sub |
| Volume `uploads/` | nội dung ảnh và file (MongoDB chỉ lưu đường dẫn) |
| Không lưu | "đang soạn tin", dữ liệu bắt tay WebRTC (offer, answer, ICE) |

## 2. Sơ đồ quan hệ

```mermaid
erDiagram
    USERS ||--o{ FRIENDSHIPS : "gui va nhan loi moi"
    USERS }o--o{ CONVERSATIONS : "la thanh vien"
    CONVERSATIONS ||--o{ MESSAGES : "chua"
    USERS ||--o{ MESSAGES : "gui"
    CONVERSATIONS ||--o{ CALLS : "co"
    USERS ||--o{ CALLS : "goi"

    USERS {
        ObjectId _id PK
        string userName UK
        string email UK
        string passwordHash
        string fullName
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
        array members
        string directKey UK
        object lastMessage
    }
    MESSAGES {
        ObjectId _id PK
        ObjectId conversationId FK
        ObjectId senderId FK
        string type
        string content
        string fileUrl
        boolean isDeleted
    }
    CALLS {
        ObjectId _id PK
        ObjectId conversationId FK
        ObjectId callerId FK
        string callType
        string status
        array participants
    }
```

## 3. Chi tiết collection

Mọi collection có `_id` (ObjectId), `createdAt`, `updatedAt` do MongoDB/Mongoose tạo.

### 3.1 users

| Trường | Kiểu | Bắt buộc | Ý nghĩa |
|---|---|---|---|
| userName | String | có | tên tài khoản, không trùng |
| email | String | có | email đăng nhập, chữ thường, không trùng |
| passwordHash | String | có | mật khẩu băm bằng bcrypt, không trả ra API |
| fullName | String | có | tên hiển thị |
| avatarUrl | String | không | ảnh đại diện |
| phone | String | không | chỉ hiện ở trang hồ sơ, không trả ra khi tìm kiếm |
| lastActiveAt | Date | không | lần cuối hoạt động |

Index: `{email:1}` unique, `{userName:1}` unique, `{fullName:1}`.

### 3.2 friendships

| Trường | Kiểu | Bắt buộc | Ý nghĩa |
|---|---|---|---|
| requesterId | ObjectId → users | có | người gửi lời mời |
| recipientId | ObjectId → users | có | người nhận |
| pairKey | String | tự sinh | 2 id sắp xếp rồi nối, chặn lời mời trùng |
| status | String | có | `pending`, `accepted` |

Từ chối, huỷ lời mời, huỷ kết bạn: xoá bản ghi.
Index: `{pairKey:1}` unique, `{recipientId:1,status:1}`, `{requesterId:1,status:1}`.

### 3.3 conversations

| Trường | Kiểu | Bắt buộc | Ý nghĩa |
|---|---|---|---|
| type | String | có | `direct`, `group` |
| name | String | với group | tên nhóm, direct để null |
| avatarUrl | String | không | ảnh nhóm; direct để null, giao diện lấy ảnh người kia |
| members | [member] | có | danh sách thành viên |
| directKey | String | với direct | 2 id sắp xếp rồi nối, unique |
| lastMessage | Object | không | tóm tắt tin cuối cho màn hình danh sách |

**member**

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| userId | ObjectId → users | thành viên |
| role | String | `leader`, `member`; direct để null |
| nickName | String | biệt danh trong cuộc trò chuyện |
| joinedAt | Date | lúc vào nhóm; direct để null |
| lastReadMessageId | ObjectId → messages | tin mới nhất đã đọc |
| unreadCount | Number | số tin chưa đọc, mặc định 0 |

**lastMessage**

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| messageId | ObjectId → messages | tin cuối |
| senderId | ObjectId → users | người gửi |
| senderName | String | tên người gửi tại lúc gửi |
| type | String | loại tin |
| content | String | nội dung xem trước |
| sentAt | Date | giờ gửi, dùng sắp xếp danh sách |

Index: `{"members.userId":1,"lastMessage.sentAt":-1}`, `{directKey:1}` unique một phần.

### 3.4 messages

| Trường | Kiểu | Bắt buộc | Ý nghĩa |
|---|---|---|---|
| conversationId | ObjectId → conversations | có | thuộc cuộc trò chuyện nào |
| senderId | ObjectId → users | có | người gửi |
| type | String | có | `text`, `image`, `file` |
| content | String | với text | nội dung, hỗ trợ Markdown |
| fileUrl | String | với image, file | đường dẫn file |
| fileName | String | không | tên file gốc |
| mimeType | String | không | định dạng file |
| size | Number | không | dung lượng (byte) |
| clientId | String | không | mã do client tạo, chống lưu trùng khi gửi lại |
| isEdited | Boolean | có | mặc định false |
| editHistory | [{content, editedAt}] | không | các nội dung cũ |
| isDeleted | Boolean | có | mặc định false |

Index: `{conversationId:1,createdAt:-1,_id:-1}`, `{senderId:1,clientId:1}` unique một phần.

### 3.5 calls (làm sau, ngoài yêu cầu đề)

| Trường | Kiểu | Bắt buộc | Ý nghĩa |
|---|---|---|---|
| conversationId | ObjectId → conversations | có | cả direct lẫn group đều có |
| callerId | ObjectId → users | có | người gọi |
| callType | String | có | `audio`, `video` |
| status | String | có | `ringing`, `ongoing`, `ended`, `missed`, `rejected` |
| participants | [{userId, joinedAt, leftAt}] | có | thời gian tham gia của từng người |

Index: `{conversationId:1,createdAt:-1}`.

## 4. Quyết định thiết kế

- **messages tách riêng:** mảng tin nhắn trong conversations sẽ phình mãi và chạm giới hạn 16MB.
- **members nhúng trong conversations:** số thành viên nhỏ và luôn được đọc cùng cuộc trò chuyện.
- **Đã gửi / Đã xem:** tin đã lưu là "Đã gửi". Một người đã xem tin khi tin trỏ bởi `lastReadMessageId` của họ mới bằng hoặc mới hơn tin đó (so theo `createdAt`, rồi `_id`).
- **unreadCount:** tăng bằng `$inc` cho mọi thành viên trừ người gửi, về 0 khi mở cuộc trò chuyện.
- **lastMessage lưu lặp:** danh sách chat tải nhanh. `senderName` có thể cũ nếu người dùng đổi tên, nhóm chấp nhận.
- **Phân trang bằng cursor:** tải tin cũ hơn tin cuối đang có, không dùng `skip`.

## 5. Redis

| Key | Nội dung | Xoá khi |
|---|---|---|
| `profile:<userId>` | hồ sơ công khai, có TTL | sửa hồ sơ |
| `friends:<userId>` | danh sách bạn, có TTL | đổi quan hệ hoặc bạn sửa hồ sơ |
| `online:<userId>` | tập socket đang mở, có TTL, gia hạn định kỳ | hết socket |

## 6. Đối chiếu với đề bài

| Chức năng | Dữ liệu dùng |
|---|---|
| Đăng ký, đăng nhập JWT | users |
| Tìm bạn, mời, chấp nhận | users, friendships |
| Chat 1-1, lịch sử | conversations, messages |
| Đã gửi, đã xem | members.lastReadMessageId |
| Tạo nhóm, thêm, xoá, rời, giải tán | conversations.members, role |
| Gửi ảnh, file | messages, volume uploads |
| Online, đang soạn tin | Redis, users.lastActiveAt |
| Gọi video 1-1 | friendships (kiểm tra quyền gọi); calls nếu làm lịch sử |

## 7. Quy tắc server phải tự kiểm tra

- Chỉ thành viên được đọc và gửi tin.
- Chỉ `leader` được xoá thành viên và giải tán nhóm; giải tán thì xoá cả tin nhắn.
- `leader` muốn rời phải chuyển quyền hoặc giải tán.
- Chat direct có đúng 2 thành viên.
- Chỉ người nhận được chấp nhận lời mời, không tự kết bạn.
- Tin có `isDeleted` không trả về `content`, `editHistory` và thông tin file.