const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { PDFDocument } = require('pdf-lib');

// =========================================================
// PAYMENT RECEIVER SETTINGS
// =========================================================
const MERCHANT_UPI_ID = '9353915687@ptaxis';
const MERCHANT_NAME = 'NexPick Campus Store';

// Optional physical printer library (safe fallback if not installed)
let printerLib = null;
try {
    printerLib = require('pdf-to-printer');
} catch (e) {
    printerLib = null;
}

const app = express();

// 1. Express Middleware Configuration
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use(session({
    secret: 'nexpick_campusease_secret_2026',
    resave: false,
    saveUninitialized: false
}));

// 2. MySQL Database Connection
// 2. MySQL Database Connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'password',
    database: 'campusease_db',
    allowPublicKeyRetrieval: true
});

db.connect((err) => {
    if (err) {
        console.error('MySQL Connection Failed:', err.message);
        return;
    }
    console.log('Connected to MySQL (campusease_db — NexPick Complete Build Ready)');
});

// Helper: Generate a random 4-digit token guaranteed unique across print & food orders
function generateUniqueToken(callback) {
    const token = Math.floor(1000 + Math.random() * 9000).toString();
    const checkSql = `
        SELECT pickup_token FROM print_orders WHERE pickup_token = ?
        UNION
        SELECT pickup_token FROM food_orders WHERE pickup_token = ?
    `;
    db.query(checkSql, [token, token], (err, rows) => {
        if (err) return callback(token);
        if (rows.length > 0) return generateUniqueToken(callback);
        callback(token);
    });
}

// Helper: Role redirect path
function getDashboardPath(role) {
    if (role === 'student') return '/student';
    if (role === 'printshop') return '/printshop';
    if (role === 'canteen') return '/canteen';
    if (role === 'medical') return '/medical';
    if (role === 'admin') return '/admin';
    return '/login';
}

// 3. Role-Based Route Protection Middleware (JSON responses for React)
function requireRole(role) {
    return (req, res, next) => {
        if (!req.session.user) {
            return res.status(401).json({ error: 'Please sign in first.' });
        }
        if (req.session.user.role !== role) {
            return res.status(403).json({ error: 'Access Denied: Unauthorized Role' });
        }
        next();
    };
}

// 4. Authentication API Routes (With Admin Approval & 5-Admin Limit)
app.get('/api/me', (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ user: null });
    }
    res.json({ user: req.session.user });
});

app.post('/api/register', (req, res) => {
    const { name, email, phone, password, role } = req.body;
    const selectedRole = Array.isArray(role) ? role[0] : (role || 'student');

    const insertUser = async () => {
        try {
            const hashedPassword = await bcrypt.hash(password, 10);
            // Students are auto-approved; all other roles require Admin approval
            const approvalStatus = selectedRole === 'student' ? 'Approved' : 'Pending';

            const sql = 'INSERT INTO users (name, email, phone, password_hash, role, approval_status) VALUES (?, ?, ?, ?, ?, ?)';
            db.query(sql, [name, email, phone, hashedPassword, selectedRole, approvalStatus], (err) => {
                if (err) {
                    console.error('Register DB Error:', err.message);
                    if (err.code === 'ER_DUP_ENTRY') {
                        return res.status(400).json({ error: 'This email is already registered.' });
                    }
                    return res.status(500).json({ error: 'Database error during registration.' });
                }

                if (approvalStatus === 'Pending') {
                    return res.json({
                        success: true,
                        approval_status: 'Pending',
                        message: 'Registration submitted! Your account requires Admin approval before you can sign in.'
                    });
                }
                res.json({
                    success: true,
                    approval_status: 'Approved',
                    message: 'Student account created! You can sign in right away.'
                });
            });
        } catch (error) {
            res.status(500).json({ error: 'Registration failed. Try again.' });
        }
    };

    // Enforce maximum 5 Admin accounts
    if (selectedRole === 'admin') {
        db.query(
            "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND approval_status != 'Rejected'",
            (err, adminRows) => {
                if (err) {
                    console.error('Admin Count DB Error:', err.message);
                    return res.status(500).json({ error: 'Registration failed. Try again.' });
                }
                if (adminRows[0].count >= 5) {
                    return res.status(400).json({
                        error: 'Maximum limit of 5 Admin accounts has already been reached.'
                    });
                }
                insertUser();
            }
        );
    } else {
        insertUser();
    }
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.query('SELECT * FROM users WHERE email = ?', [email], async (err, results) => {
        if (err || results.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }
        const user = results[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // Block unapproved or rejected non-student accounts
        if (user.approval_status === 'Pending') {
            return res.status(403).json({
                error: `Your ${user.role.toUpperCase()} account is awaiting Admin approval.`
            });
        }
        if (user.approval_status === 'Rejected') {
            return res.status(403).json({
                error: 'Your account registration request was rejected by the Administrator.'
            });
        }

        req.session.user = {
            user_id: user.user_id,
            name: user.name,
            email: user.email,
            role: user.role
        };

        res.json({
            success: true,
            user: req.session.user,
            redirectTo: getDashboardPath(user.role)
        });
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(() => {
        res.json({ success: true });
    });
});

// =========================================================
// 5. STUDENT PORTAL: MAIN SERVICE HUB + 3 SEPARATE PAGES
// =========================================================

app.get('/api/student', requireRole('student'), (req, res) => {
    const userId = req.session.user.user_id;
    const statsSql = `
        SELECT
            (SELECT COUNT(*) FROM print_orders WHERE user_id = ? AND status != 'Collected') AS activePrints,
            (SELECT COUNT(*) FROM canteen_items WHERE is_available = TRUE) AS availableDishes,
            (SELECT COUNT(*) FROM food_orders WHERE user_id = ? AND status != 'Collected') AS activeFoods,
            (SELECT COUNT(*) FROM emergency_alerts WHERE student_id = ? AND status != 'Resolved') AS activeAlerts
    `;
    db.query(statsSql, [userId, userId, userId], (err, rows) => {
        const stats = (rows && rows[0]) ? rows[0] : { activePrints: 0, availableDishes: 0, activeFoods: 0, activeAlerts: 0 };
        res.json({
            user: req.session.user,
            stats: stats
        });
    });
});

app.get('/api/student/print', requireRole('student'), (req, res) => {
    const userId = req.session.user.user_id;
    const printSql = 'SELECT * FROM print_orders WHERE user_id = ? ORDER BY created_at ASC, print_id ASC';
    db.query(printSql, [userId], (err, orders) => {
        res.json({
            user: req.session.user,
            orders: orders || []
        });
    });
});

app.get('/api/student/canteen', requireRole('student'), (req, res) => {
    const userId = req.session.user.user_id;
    const menuSql = 'SELECT * FROM canteen_items ORDER BY category, name';
    const foodSql = `
        SELECT f.*, c.name AS item_name, c.price 
        FROM food_orders f 
        JOIN canteen_items c ON f.item_id = c.item_id 
        WHERE f.user_id = ? 
        ORDER BY f.created_at ASC, f.order_id ASC
    `;
    db.query(menuSql, (err, menuItems) => {
        db.query(foodSql, [userId], (err2, foodOrders) => {
            res.json({
                user: req.session.user,
                menuItems: menuItems || [],
                foodOrders: foodOrders || []
            });
        });
    });
});

app.get('/api/student/medical', requireRole('student'), (req, res) => {
    const userId = req.session.user.user_id;
    const alertSql = 'SELECT * FROM emergency_alerts WHERE student_id = ? ORDER BY created_at DESC LIMIT 10';
    db.query(alertSql, [userId], (err, medicalAlerts) => {
        res.json({
            user: req.session.user,
            medicalAlerts: medicalAlerts || []
        });
    });
});

// 6. Quick-Print File Upload & Cost Calculation
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const safeName = Date.now() + '-' + file.originalname.replace(/\s+/g, '_');
        cb(null, safeName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (allowed.includes(file.mimetype)) cb(null, true);
        else cb(new Error('Only PDF, JPG, and PNG files are allowed.'));
    }
});

app.post('/api/upload-print', requireRole('student'), (req, res) => {
    upload.single('document')(req, res, async (uploadErr) => {
        if (uploadErr) {
            return res.status(400).json({ error: uploadErr.message || 'Failed to upload file. Max size 10MB (PDF/JPG/PNG).' });
        }

        try {
            if (!req.file) {
                return res.status(400).json({ error: 'Please select a valid PDF, JPG, or PNG file.' });
            }

            const userId = req.session.user.user_id;
            const color_mode = req.body.color_mode === 'color' ? 'color' : 'bw';
            const duplex = req.body.duplex === 'double' ? 'double' : 'single';
            const paper_size = req.body.paper_size === 'A3' ? 'A3' : 'A4';
            const binding = req.body.binding === 'spiral' ? 'spiral' : 'none';
            const copies = Math.max(1, parseInt(req.body.copies, 10) || 1);

            let pages = 1;
            if (req.file.mimetype === 'application/pdf') {
                try {
                    const pdfBytes = fs.readFileSync(req.file.path);
                    const pdfDoc = await PDFDocument.load(pdfBytes);
                    pages = pdfDoc.getPageCount();
                } catch (pdfErr) {
                    pages = 1;
                }
            }

            let ratePerPage = color_mode === 'color' ? 5 : 2;
            if (paper_size === 'A3') ratePerPage += 3;

            let singleCopyCost = pages * ratePerPage;
            if (duplex === 'double' && pages > 1) {
                singleCopyCost = Math.round(singleCopyCost * 0.9);
            }

            const bindingCost = binding === 'spiral' ? 30 : 0;
            const totalCost = (singleCopyCost * copies) + bindingCost;

            const sql = `
                INSERT INTO print_orders 
                (user_id, file_name, file_path, pages, copies, color_mode, duplex, paper_size, binding, total_cost, payment_status, pickup_token)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', NULL)
            `;
            const values = [userId, req.file.originalname, req.file.filename, pages, copies, color_mode, duplex, paper_size, binding, totalCost];

            db.query(sql, values, (err, result) => {
                if (err) {
                    console.error('Database insert error:', err.message);
                    return res.status(500).json({ error: 'Database error while saving print order.' });
                }
                res.json({
                    success: true,
                    orderId: result.insertId,
                    redirectTo: `/payment/print/${result.insertId}`
                });
            });
        } catch (err) {
            res.status(500).json({ error: 'Failed to upload file. Max size 10MB (PDF/JPG/PNG).' });
        }
    });
});

// 7. Canteen Pre-Order Creation
app.post('/api/canteen/order', requireRole('student'), (req, res) => {
    const userId = req.session.user.user_id;
    const { item_id, quantity, pickup_slot } = req.body;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);

    db.query('SELECT * FROM canteen_items WHERE item_id = ? AND is_available = TRUE', [item_id], (err, items) => {
        if (err || items.length === 0) {
            return res.status(400).json({ error: 'Selected food item is currently out of stock.' });
        }
        const item = items[0];
        const totalCost = item.price * qty;

        const sql = `
            INSERT INTO food_orders (user_id, item_id, quantity, pickup_slot, total_cost, payment_status, pickup_token) 
            VALUES (?, ?, ?, ?, ?, 'Pending', NULL)
        `;
        db.query(sql, [userId, item_id, qty, pickup_slot, totalCost], (err2, result) => {
            if (err2) return res.status(500).json({ error: 'Failed to place canteen pre-order.' });
            res.json({
                success: true,
                orderId: result.insertId,
                redirectTo: `/payment/food/${result.insertId}`
            });
        });
    });
});

// 8. UPI Payment Checkout & 12-Digit UTR Verification
app.get('/api/payment/:type/:id', requireRole('student'), (req, res) => {
    const { type, id } = req.params;
    const userId = req.session.user.user_id;

    if (type === 'print') {
        db.query('SELECT * FROM print_orders WHERE print_id = ? AND user_id = ?', [id, userId], (err, rows) => {
            if (err || rows.length === 0) {
                return res.status(404).json({ error: 'Print order not found.', backUrl: '/student/print' });
            }
            const order = rows[0];
            if (order.payment_status === 'Paid') {
                return res.json({ alreadyPaid: true, message: 'This print order is already paid.', backUrl: '/student/print' });
            }
            const formattedAmt = Number(order.total_cost).toFixed(2);
            const upiLink = `upi://pay?pa=${encodeURIComponent(MERCHANT_UPI_ID)}&pn=${encodeURIComponent(MERCHANT_NAME)}&am=${formattedAmt}&cu=INR&tn=${encodeURIComponent('NexPick-Print-' + order.print_id)}`;

            res.json({
                user: req.session.user,
                type: 'print',
                orderId: order.print_id,
                backUrl: '/student/print',
                title: `Quick-Print: ${order.file_name}`,
                details: `${order.pages} page(s) × ${order.copies} copy(s) | ${order.color_mode === 'color' ? 'Color' : 'B&W'}, ${order.paper_size}`,
                amount: formattedAmt,
                merchantUpi: MERCHANT_UPI_ID,
                merchantName: MERCHANT_NAME,
                upiLink: upiLink
            });
        });
    } else if (type === 'food') {
        const sql = `
            SELECT f.*, c.name AS item_name 
            FROM food_orders f 
            JOIN canteen_items c ON f.item_id = c.item_id 
            WHERE f.order_id = ? AND f.user_id = ?
        `;
        db.query(sql, [id, userId], (err, rows) => {
            if (err || rows.length === 0) {
                return res.status(404).json({ error: 'Food order not found.', backUrl: '/student/canteen' });
            }
            const order = rows[0];
            if (order.payment_status === 'Paid') {
                return res.json({ alreadyPaid: true, message: 'This canteen order is already paid.', backUrl: '/student/canteen' });
            }
            const formattedAmt = Number(order.total_cost).toFixed(2);
            const upiLink = `upi://pay?pa=${encodeURIComponent(MERCHANT_UPI_ID)}&pn=${encodeURIComponent(MERCHANT_NAME)}&am=${formattedAmt}&cu=INR&tn=${encodeURIComponent('NexPick-Food-' + order.order_id)}`;

            res.json({
                user: req.session.user,
                type: 'food',
                orderId: order.order_id,
                backUrl: '/student/canteen',
                title: `Canteen Pre-Order: ${order.item_name} (×${order.quantity})`,
                details: `Pickup Slot: ${order.pickup_slot}`,
                amount: formattedAmt,
                merchantUpi: MERCHANT_UPI_ID,
                merchantName: MERCHANT_NAME,
                upiLink: upiLink
            });
        });
    } else {
        res.status(400).json({ error: 'Invalid payment type.', backUrl: '/student' });
    }
});

app.post('/api/payment/confirm', requireRole('student'), (req, res) => {
    const { type, order_id, upi_ref } = req.body;
    const userId = req.session.user.user_id;
    const cleanUtr = (upi_ref || '').trim();

    if (!/^\d{12}$/.test(cleanUtr)) {
        return res.status(400).json({
            error: 'Payment NOT confirmed! Please complete the UPI transfer and enter the valid 12-digit UTR / Transaction ID.'
        });
    }

    const dupSql = `
        SELECT payment_id FROM print_orders WHERE payment_id = ? AND NOT (print_id = ? AND ? = 'print')
        UNION
        SELECT payment_id FROM food_orders WHERE payment_id = ? AND NOT (order_id = ? AND ? = 'food')
    `;
    db.query(dupSql, [cleanUtr, order_id, type, cleanUtr, order_id, type], (dupErr, dupRows) => {
        if (!dupErr && dupRows.length > 0) {
            return res.status(400).json({
                error: `This 12-digit UTR (${cleanUtr}) has already been submitted for another order.`
            });
        }

        if (type === 'print') {
            const sql = `
                UPDATE print_orders 
                SET payment_status = 'Verifying', payment_id = ?, pickup_token = NULL 
                WHERE print_id = ? AND user_id = ? AND payment_status != 'Paid'
            `;
            db.query(sql, [cleanUtr, order_id, userId], (err) => {
                if (err) return res.status(500).json({ error: 'Failed to submit UPI reference.' });
                res.json({
                    success: true,
                    redirectTo: '/student/print',
                    message: `UTR ${cleanUtr} submitted for Print Order #${order_id}. Your order will be marked Paid and your 4-digit token will appear once the Print Shop verifies receipt.`
                });
            });
        } else if (type === 'food') {
            const sql = `
                UPDATE food_orders 
                SET payment_status = 'Verifying', payment_id = ?, pickup_token = NULL 
                WHERE order_id = ? AND user_id = ? AND payment_status != 'Paid'
            `;
            db.query(sql, [cleanUtr, order_id, userId], (err) => {
                if (err) return res.status(500).json({ error: 'Failed to submit UPI reference.' });
                res.json({
                    success: true,
                    redirectTo: '/student/canteen',
                    message: `UTR ${cleanUtr} submitted for Canteen Order #${order_id}. Your order will be marked Paid and your 4-digit token will appear once Canteen Staff verifies receipt.`
                });
            });
        } else {
            res.status(400).json({ error: 'Invalid payment type.' });
        }
    });
});

// 9. Print Shop Dashboard
app.get('/api/printshop', requireRole('printshop'), (req, res) => {
    const sql = `
        SELECT p.*, u.name AS student_name, u.phone 
        FROM print_orders p 
        JOIN users u ON p.user_id = u.user_id 
        ORDER BY p.created_at ASC, p.print_id ASC
    `;
    db.query(sql, (err, orders) => {
        res.json({
            user: req.session.user,
            orders: orders || []
        });
    });
});

app.post('/api/printshop/verify-payment', requireRole('printshop'), (req, res) => {
    const { print_id, action } = req.body;

    if (action === 'reject') {
        db.query(
            "UPDATE print_orders SET payment_status = 'Rejected', pickup_token = NULL WHERE print_id = ?",
            [print_id],
            (err) => {
                if (err) return res.status(500).json({ error: 'Failed to reject payment.' });
                res.json({ success: true, isErrorNotice: true, message: `Payment rejected for Print Order #${print_id}. No token generated.` });
            }
        );
        return;
    }

    generateUniqueToken((pickupToken) => {
        db.query(
            "UPDATE print_orders SET payment_status = 'Paid', pickup_token = ? WHERE print_id = ? AND payment_status = 'Verifying'",
            [pickupToken, print_id],
            (err, result) => {
                if (err || result.affectedRows === 0) {
                    return res.status(400).json({ error: 'Unable to verify payment (student must submit UTR first).' });
                }
                res.json({
                    success: true,
                    message: `Payment Verified for Print Order #${print_id}! Marked as Paid and Pickup Token #${pickupToken} issued.`
                });
            }
        );
    });
});

app.post('/api/printshop/update-status', requireRole('printshop'), (req, res) => {
    const { print_id, status, token_input } = req.body;

    db.query('SELECT * FROM print_orders WHERE print_id = ?', [print_id], async (err, rows) => {
        if (err || rows.length === 0) return res.status(404).json({ error: 'Print order not found.' });
        const order = rows[0];

        if (order.payment_status !== 'Paid') {
            return res.status(400).json({
                error: `Cannot process Order #${print_id}: Payment is currently ${order.payment_status}. Verify UPI payment first.`
            });
        }

        const fullFilePath = path.join(__dirname, 'uploads', order.file_path);

        if (status === 'Collected') {
            if (!token_input || token_input.trim() !== order.pickup_token) {
                return res.status(400).json({
                    error: `Invalid Pickup Token for Order #${print_id}! Ask student for their 4-digit token.`
                });
            }

            if (order.file_path && order.file_path !== 'PURGED' && fs.existsSync(fullFilePath)) {
                try {
                    fs.unlinkSync(fullFilePath);
                } catch (unlinkErr) {
                    console.error('File purge warning:', unlinkErr.message);
                }
            }

            db.query(
                "UPDATE print_orders SET status = 'Collected', file_path = 'PURGED' WHERE print_id = ?",
                [print_id],
                (upErr) => {
                    if (upErr) return res.status(500).json({ error: 'Failed to update order.' });
                    return res.json({
                        success: true,
                        message: `Token Verified! Order #${print_id} Collected and file automatically PURGED from server.`
                    });
                }
            );
            return;
        }

        let printerNote = '';
        if (status === 'Printing' && printerLib && order.file_path !== 'PURGED' && fs.existsSync(fullFilePath)) {
            try {
                let printablePdfPath = fullFilePath;
                let isTempPdf = false;
                const ext = path.extname(fullFilePath).toLowerCase();

                if (ext === '.jpg' || ext === '.jpeg' || ext === '.png') {
                    const pdfDoc = await PDFDocument.create();
                    const imgBytes = fs.readFileSync(fullFilePath);
                    const embeddedImg = ext === '.png'
                        ? await pdfDoc.embedPng(imgBytes)
                        : await pdfDoc.embedJpg(imgBytes);
                    const page = pdfDoc.addPage([embeddedImg.width, embeddedImg.height]);
                    page.drawImage(embeddedImg, { x: 0, y: 0, width: embeddedImg.width, height: embeddedImg.height });
                    printablePdfPath = path.join(__dirname, 'uploads', `temp_print_${order.print_id}.pdf`);
                    fs.writeFileSync(printablePdfPath, await pdfDoc.save());
                    isTempPdf = true;
                }

                await printerLib.print(printablePdfPath, {
                    copies: order.copies || 1,
                    monochrome: order.color_mode === 'bw',
                    side: order.duplex === 'double' ? 'duplex' : 'simplex',
                    paperSize: order.paper_size || 'A4'
                });

                if (isTempPdf && fs.existsSync(printablePdfPath)) {
                    fs.unlinkSync(printablePdfPath);
                }
                printerNote = ' File automatically sent to connected printer!';
            } catch (pErr) {
                printerNote = ' (Printer not connected — status updated in queue).';
            }
        }

        db.query('UPDATE print_orders SET status = ? WHERE print_id = ?', [status, print_id], (updateErr) => {
            if (updateErr) return res.status(500).json({ error: 'Failed to update print status.' });
            res.json({
                success: true,
                message: `Print Order #${print_id} marked as ${status}.${printerNote}`
            });
        });
    });
});

// 10. Canteen Staff Dashboard
app.get('/api/canteen', requireRole('canteen'), (req, res) => {
    const menuSql = 'SELECT * FROM canteen_items ORDER BY category, name';
    const orderSql = `
        SELECT f.*, u.name AS student_name, u.phone, c.name AS item_name 
        FROM food_orders f 
        JOIN users u ON f.user_id = u.user_id 
        JOIN canteen_items c ON f.item_id = c.item_id 
        ORDER BY f.created_at ASC, f.order_id ASC
    `;
    db.query(menuSql, (err, menuItems) => {
        db.query(orderSql, (err2, foodOrders) => {
            res.json({
                user: req.session.user,
                menuItems: menuItems || [],
                foodOrders: foodOrders || []
            });
        });
    });
});

app.post('/api/canteen/verify-payment', requireRole('canteen'), (req, res) => {
    const { order_id, action } = req.body;

    if (action === 'reject') {
        db.query(
            "UPDATE food_orders SET payment_status = 'Rejected', pickup_token = NULL WHERE order_id = ?",
            [order_id],
            (err) => {
                if (err) return res.status(500).json({ error: 'Failed to reject payment.' });
                res.json({ success: true, isErrorNotice: true, message: `Payment rejected for Food Order #${order_id}. No token generated.` });
            }
        );
        return;
    }

    generateUniqueToken((pickupToken) => {
        db.query(
            "UPDATE food_orders SET payment_status = 'Paid', pickup_token = ? WHERE order_id = ? AND payment_status = 'Verifying'",
            [pickupToken, order_id],
            (err, result) => {
                if (err || result.affectedRows === 0) {
                    return res.status(400).json({ error: 'Unable to verify payment (student must submit UTR first).' });
                }
                res.json({
                    success: true,
                    message: `Payment Verified for Food Order #${order_id}! Marked as Paid and Pickup Token #${pickupToken} issued.`
                });
            }
        );
    });
});

app.post('/api/canteen/add-item', requireRole('canteen'), (req, res) => {
    const { name, category, price } = req.body;
    db.query('INSERT INTO canteen_items (name, category, price, is_available) VALUES (?, ?, ?, TRUE)', [name, category, price], (err) => {
        if (err) return res.status(500).json({ error: 'Failed to add menu item.' });
        res.json({ success: true, message: `${name} added to canteen menu.` });
    });
});

app.post('/api/canteen/toggle-item', requireRole('canteen'), (req, res) => {
    const { item_id } = req.body;
    db.query('UPDATE canteen_items SET is_available = NOT is_available WHERE item_id = ?', [item_id], (err) => {
        if (err) return res.status(500).json({ error: 'Failed to update item availability.' });
        res.json({ success: true, message: 'Menu item stock status updated.' });
    });
});

app.post('/api/canteen/update-order', requireRole('canteen'), (req, res) => {
    const { order_id, status, token_input } = req.body;

    db.query('SELECT * FROM food_orders WHERE order_id = ?', [order_id], (err, rows) => {
        if (err || rows.length === 0) return res.status(404).json({ error: 'Food order not found.' });
        const order = rows[0];

        if (order.payment_status !== 'Paid') {
            return res.status(400).json({
                error: `Cannot process Order #${order_id}: Payment is currently ${order.payment_status}. Verify UPI payment first.`
            });
        }

        if (status === 'Collected') {
            if (!token_input || token_input.trim() !== order.pickup_token) {
                return res.status(400).json({
                    error: `Invalid Pickup Token for Food Order #${order_id}! Ask student for their 4-digit token.`
                });
            }
        }

        db.query('UPDATE food_orders SET status = ? WHERE order_id = ?', [status, order_id], (upErr) => {
            if (upErr) return res.status(500).json({ error: 'Failed to update food order status.' });
            res.json({ success: true, message: `Food Order #${order_id} marked as ${status}.` });
        });
    });
});

// 11. Emergency Campus Medical Alert Routes
app.post('/api/medical/alert', requireRole('student'), (req, res) => {
    const studentId = req.session.user.user_id;
    const { campus_location, description } = req.body;
    const note = description && description.trim() !== '' ? description.trim() : 'Urgent Medical Assistance / First Aid Needed';

    const sql = 'INSERT INTO emergency_alerts (student_id, campus_location, description, status) VALUES (?, ?, ?, "Active")';
    db.query(sql, [studentId, campus_location, note], (err) => {
        if (err) return res.status(500).json({ error: 'Failed to send emergency alert.' });
        res.json({
            success: true,
            message: 'EMERGENCY MEDICAL ALERT SENT! Campus Medical Staff have been alerted immediately.'
        });
    });
});

app.get('/api/medical', requireRole('medical'), (req, res) => {
    const sql = `
        SELECT e.*, u.name AS student_name, u.phone, u.email 
        FROM emergency_alerts e 
        JOIN users u ON e.student_id = u.user_id 
        ORDER BY FIELD(e.status, 'Active', 'Dispatched', 'Resolved'), e.created_at ASC
    `;
    db.query(sql, (err, alerts) => {
        res.json({
            user: req.session.user,
            alerts: alerts || []
        });
    });
});

app.post('/api/medical/update-status', requireRole('medical'), (req, res) => {
    const { alert_id, status } = req.body;
    db.query('UPDATE emergency_alerts SET status = ? WHERE alert_id = ?', [status, alert_id], (err) => {
        if (err) return res.status(500).json({ error: 'Failed to update emergency alert.' });
        res.json({ success: true, message: `Emergency Alert #${alert_id} updated to ${status}.` });
    });
});

// 12. Administrator Dashboard (Account Approvals + 5-Admin Limit)
app.get('/api/admin', requireRole('admin'), (req, res) => {
    const sql = `
        SELECT user_id, name, email, phone, role, approval_status, created_at 
        FROM users 
        ORDER BY FIELD(approval_status, 'Pending', 'Approved', 'Rejected'), created_at DESC
    `;
    db.query(sql, (err, users) => {
        res.json({
            user: req.session.user,
            users: users || [],
            merchantUpi: MERCHANT_UPI_ID
        });
    });
});

app.post('/api/admin/approve-user', requireRole('admin'), (req, res) => {
    const { user_id, action } = req.body;

    if (action === 'reject') {
        db.query("UPDATE users SET approval_status = 'Rejected' WHERE user_id = ?", [user_id], (err) => {
            if (err) return res.status(500).json({ error: 'Failed to reject user.' });
            res.json({ success: true, message: `User #${user_id} registration rejected.` });
        });
        return;
    }

    db.query('SELECT role FROM users WHERE user_id = ?', [user_id], (err, targetRows) => {
        if (err || targetRows.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        const approveNow = () => {
            db.query("UPDATE users SET approval_status = 'Approved' WHERE user_id = ?", [user_id], (upErr) => {
                if (upErr) return res.status(500).json({ error: 'Failed to approve user.' });
                res.json({ success: true, message: `User #${user_id} has been APPROVED and can now log in.` });
            });
        };

        if (targetRows[0].role === 'admin') {
            db.query(
                "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND approval_status = 'Approved'",
                (countErr, adminRows) => {
                    if (countErr) return res.status(500).json({ error: 'Error verifying admin count.' });
                    if (adminRows[0].count >= 5) {
                        return res.status(400).json({
                            error: 'Cannot approve: Maximum limit of 5 approved Admin accounts reached.'
                        });
                    }
                    approveNow();
                }
            );
        } else {
            approveNow();
        }
    });
});

app.post('/api/admin/update-role', requireRole('admin'), (req, res) => {
    const { user_id, role } = req.body;

    const doUpdate = () => {
        db.query(
            "UPDATE users SET role = ?, approval_status = 'Approved' WHERE user_id = ?",
            [role, user_id],
            (err) => {
                if (err) return res.status(500).json({ error: 'Failed to update user role.' });
                res.json({ success: true, message: `User #${user_id} role updated to ${role} and approved.` });
            }
        );
    };

    if (role === 'admin') {
        db.query(
            "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND approval_status = 'Approved' AND user_id != ?",
            [user_id],
            (countErr, adminRows) => {
                if (countErr) return res.status(500).json({ error: 'Error updating user role.' });
                if (adminRows[0].count >= 5) {
                    return res.status(400).json({
                        error: 'Cannot assign Admin role: Maximum limit of 5 Admin accounts reached.'
                    });
                }
                doUpdate();
            }
        );
    } else {
        doUpdate();
    }
});

// Serve built React app (optional production mode after `npm run build` in client/)
const clientDistPath = path.join(__dirname, 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.use((req, res) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.sendFile(path.join(clientDistPath, 'index.html'));
    });
}

app.listen(3000, () => {
    console.log('NexPick (CampusEase) Backend API running at http://localhost:3000');
});
