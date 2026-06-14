-- Seed Data for Daily Expense Tracker
-- Populates Categories, a Demo User, Settings, and Sample Expenses

-- 1. Insert Categories (with professional color coding for graphs)
INSERT INTO CATEGORIES (name, color) VALUES ('Food', '#EF4444');          -- Tailwind Red 500
INSERT INTO CATEGORIES (name, color) VALUES ('Transport', '#3B82F6');     -- Tailwind Blue 500
INSERT INTO CATEGORIES (name, color) VALUES ('Shopping', '#F59E0B');      -- Tailwind Amber 500
INSERT INTO CATEGORIES (name, color) VALUES ('Education', '#10B981');     -- Tailwind Emerald 500
INSERT INTO CATEGORIES (name, color) VALUES ('Healthcare', '#8B5CF6');    -- Tailwind Violet 500
INSERT INTO CATEGORIES (name, color) VALUES ('Entertainment', '#EC4899'); -- Tailwind Pink 500
INSERT INTO CATEGORIES (name, color) VALUES ('Bills', '#6B7280');         -- Tailwind Gray 500
INSERT INTO CATEGORIES (name, color) VALUES ('Others', '#9CA3AF');        -- Tailwind Gray 400

-- 2. Insert Demo User (password: Password123)
INSERT INTO USERS (username, email, password_hash) 
VALUES ('demouser', 'demo@demo.com', 'e1f82f763a8e97bd:96c74199f05d12106603d53dc0468827a008eb53cb1cfdcc6531cd5d3fcfc979f651cdba1b06ad3e722947fef63b2866b8695a87aacf4a80042defc542139feb');

-- 3. Insert Settings for Demo User (User ID = 1 since it is the first record)
INSERT INTO SETTINGS (user_id, reminder_enabled, reminder_interval_hours, alarm_sound, currency)
VALUES (1, 1, 1, 'digital_watch', 'USD');

-- 4. Insert Sample Expenses for Demo User (assuming IDs correspond to sequential insertions)
-- Today's expenses
INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 1, 15.50, SYSDATE, 'Lunch at Subway');

INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 2, 8.00, SYSDATE, 'Uber ride to office');

-- Yesterday's expenses
INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 3, 120.00, SYSDATE - 1, 'New Office Shoes');

INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 7, 75.00, SYSDATE - 1, 'Internet Monthly Bill');

-- Last week's expenses
INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 1, 45.30, SYSDATE - 4, 'Grocery shopping at Walmart');

INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 5, 30.00, SYSDATE - 6, 'Pharmacy - Cold Medicine');

-- Last month's expenses
INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 4, 350.00, SYSDATE - 20, 'Online Course - JavaScript Cert');

INSERT INTO EXPENSES (user_id, category_id, amount, expense_date, description)
VALUES (1, 6, 25.00, SYSDATE - 25, 'Movie Ticket & Snacks');

-- Commit transaction
COMMIT;
/
