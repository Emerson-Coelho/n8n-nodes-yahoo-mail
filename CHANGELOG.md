# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-08-19

### Added

#### 🎯 Core Features
- **Yahoo Mail Trigger Node**: Real-time IMAP IDLE monitoring for new emails
- **Yahoo Mail Action Node**: Complete CRUD operations for email management
- **Yahoo App Password Authentication**: Secure authentication without OAuth2 complexity

#### 📧 Email Operations
- **Message Management**:
  - List messages with advanced filtering (unread, flagged, search, date range)
  - Get complete message details (headers, body, attachments)
  - Download messages in RFC822 format
  - Mark messages (seen, flagged, answered)
  - Move messages between folders
  - Delete messages (soft/hard delete)

- **Email Composition**:
  - Send new emails with attachments
  - Reply to messages (maintain threading with `In-Reply-To`/`References`)
  - Forward messages with original content
  - Support for HTML/text content

- **Attachment Handling**:
  - List message attachments
  - Download attachments as binary data
  - Support for multiple attachment types
  - Proper MIME type detection

#### 📁 Folder Management
- List all mailboxes/folders
- Create new folders
- Delete folders  
- Empty trash functionality

#### 🔧 Technical Features
- **Resilient Connections**: Automatic reconnection with exponential backoff
- **Type Safety**: Full TypeScript implementation with proper n8n interfaces
- **Performance**: Efficient IMAP/SMTP connection management
- **Error Handling**: Comprehensive error handling and logging
- **Memory Management**: Proper cleanup of connections and resources

#### 📚 Documentation
- Complete README with installation instructions
- Step-by-step Yahoo App Password setup guide
- Workflow examples and use cases
- Troubleshooting guide
- API documentation with TypeScript types

#### 🧪 Quality Assurance
- ESLint configuration with n8n-specific rules
- Prettier code formatting
- Jest testing framework setup
- Basic unit tests for utility functions
- Build automation with TypeScript compilation

#### 🛠 Development Tools
- Installation scripts for Linux/Windows
- Example workflow JSON for immediate testing
- Comprehensive TypeScript configuration
- Professional package.json with proper n8n community node setup

### Technical Details

#### Dependencies
- **Runtime**: Node.js 20+
- **IMAP**: `imapflow` v1.0.164 for modern IMAP operations
- **SMTP**: `nodemailer` v6.9.7 for reliable email sending
- **Framework**: n8n-workflow v1.40.0+ compatibility

#### Supported Operations
- **Trigger**: Real-time email monitoring via IMAP IDLE
- **Actions**: 11 operations across messages and mailboxes
- **Authentication**: Yahoo App Password (no OAuth2 required)
- **Protocols**: IMAP over TLS (port 993), SMTP over SSL (port 465) or STARTTLS (port 587)

#### Performance
- Efficient connection pooling
- Configurable ping intervals for IDLE connections
- Smart reconnection logic
- Minimal memory footprint

### Installation
```bash
npm install n8n-nodes-yahoo-mail --location=global
```

### Requirements
- n8n self-hosted instance (not supported on n8n Cloud)
- Yahoo account with 2FA enabled
- Generated Yahoo App Password

---

*This is the initial release of n8n-nodes-yahoo-mail. For support, please see the [GitHub repository](https://github.com/your-username/n8n-nodes-yahoo-mail).*
