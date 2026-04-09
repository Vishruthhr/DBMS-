-- ============================================================
-- Online Examination Management System — Database Schema
-- DBMS Mini Project | Normalized to 3NF
-- ============================================================

-- Create database
CREATE DATABASE IF NOT EXISTS exam_system;
USE exam_system;

-- ============================================================
-- 1. STUDENT table — stores student account information
-- ============================================================
CREATE TABLE IF NOT EXISTS STUDENT (
    student_id   INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(100) NOT NULL,
    email        VARCHAR(150) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,  -- bcrypt hashed
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 2. ADMIN table — stores admin account information
-- ============================================================
CREATE TABLE IF NOT EXISTS ADMIN (
    admin_id     INT AUTO_INCREMENT PRIMARY KEY,
    username     VARCHAR(50)  NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,  -- bcrypt hashed
    name         VARCHAR(100) NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ============================================================
-- 3. EXAM table — stores exam metadata
-- ============================================================
CREATE TABLE IF NOT EXISTS EXAM (
    exam_id      INT AUTO_INCREMENT PRIMARY KEY,
    title        VARCHAR(200) NOT NULL,
    description  TEXT,
    duration     INT NOT NULL DEFAULT 30,         -- duration in minutes
    total_marks  INT NOT NULL DEFAULT 0,
    status       ENUM('active','inactive','upcoming') DEFAULT 'active',
    created_by   INT,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES ADMIN(admin_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- 4. QUESTION table — stores questions for each exam
-- ============================================================
CREATE TABLE IF NOT EXISTS QUESTION (
    question_id  INT AUTO_INCREMENT PRIMARY KEY,
    exam_id      INT NOT NULL,
    question_text TEXT NOT NULL,
    marks        INT NOT NULL DEFAULT 1,
    question_order INT DEFAULT 0,
    FOREIGN KEY (exam_id) REFERENCES EXAM(exam_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 5. OPTION table — stores options for each question
-- ============================================================
CREATE TABLE IF NOT EXISTS `OPTION` (
    option_id    INT AUTO_INCREMENT PRIMARY KEY,
    question_id  INT NOT NULL,
    option_text  TEXT NOT NULL,
    is_correct   BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (question_id) REFERENCES QUESTION(question_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 6. ENROLLMENT table — tracks which students are enrolled for which exams
-- ============================================================
CREATE TABLE IF NOT EXISTS ENROLLMENT (
    enrollment_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id    INT NOT NULL,
    exam_id       INT NOT NULL,
    enrolled_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_enrollment (student_id, exam_id),
    FOREIGN KEY (student_id) REFERENCES STUDENT(student_id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id)    REFERENCES EXAM(exam_id)    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 7. RESULT table — stores exam results for each student
-- ============================================================
CREATE TABLE IF NOT EXISTS RESULT (
    result_id     INT AUTO_INCREMENT PRIMARY KEY,
    student_id    INT NOT NULL,
    exam_id       INT NOT NULL,
    score         INT NOT NULL DEFAULT 0,
    total_marks   INT NOT NULL DEFAULT 0,
    percentage    DECIMAL(5,2) DEFAULT 0.00,
    submitted_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES STUDENT(student_id) ON DELETE CASCADE,
    FOREIGN KEY (exam_id)    REFERENCES EXAM(exam_id)    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- 8. STUDENT_ANSWER table — stores individual answers
-- ============================================================
CREATE TABLE IF NOT EXISTS STUDENT_ANSWER (
    answer_id         INT AUTO_INCREMENT PRIMARY KEY,
    result_id         INT NOT NULL,
    question_id       INT NOT NULL,
    selected_option_id INT,
    is_correct        BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (result_id)         REFERENCES RESULT(result_id)     ON DELETE CASCADE,
    FOREIGN KEY (question_id)       REFERENCES QUESTION(question_id) ON DELETE CASCADE,
    FOREIGN KEY (selected_option_id) REFERENCES `OPTION`(option_id)  ON DELETE SET NULL
) ENGINE=InnoDB;

-- ============================================================
-- INDEXES for performance
-- ============================================================
CREATE INDEX idx_question_exam ON QUESTION(exam_id);
CREATE INDEX idx_option_question ON `OPTION`(question_id);
CREATE INDEX idx_result_student ON RESULT(student_id);
CREATE INDEX idx_result_exam ON RESULT(exam_id);
CREATE INDEX idx_answer_result ON STUDENT_ANSWER(result_id);

-- ============================================================
-- SAMPLE DATA
-- ============================================================

-- Admins (password: admin123)
INSERT INTO ADMIN (username, password, name) VALUES
('admin', '$2a$10$qG6P0PZ/Vg7j6G8cWQBPKeQJ1vRC0R8OodNxSFm4Y8bfAWXvS8YKO', 'System Administrator'),
('examadmin', '$2a$10$qG6P0PZ/Vg7j6G8cWQBPKeQJ1vRC0R8OodNxSFm4Y8bfAWXvS8YKO', 'Exam Manager');

-- Students (password: student123)
INSERT INTO STUDENT (name, email, password) VALUES
('Aarav Sharma',   'aarav@example.com',   '$2a$10$Xn7G5Y3Y6D9K8VjEw2B.eOzl3QyV8VvZ5W7C5BxA9YqH2X6K4mFRa'),
('Priya Patel',    'priya@example.com',   '$2a$10$Xn7G5Y3Y6D9K8VjEw2B.eOzl3QyV8VvZ5W7C5BxA9YqH2X6K4mFRa'),
('Rahul Kumar',    'rahul@example.com',   '$2a$10$Xn7G5Y3Y6D9K8VjEw2B.eOzl3QyV8VvZ5W7C5BxA9YqH2X6K4mFRa'),
('Sneha Reddy',    'sneha@example.com',   '$2a$10$Xn7G5Y3Y6D9K8VjEw2B.eOzl3QyV8VvZ5W7C5BxA9YqH2X6K4mFRa'),
('Vikram Singh',   'vikram@example.com',  '$2a$10$Xn7G5Y3Y6D9K8VjEw2B.eOzl3QyV8VvZ5W7C5BxA9YqH2X6K4mFRa');

-- Exams
INSERT INTO EXAM (title, description, duration, total_marks, status, created_by) VALUES
('DBMS Fundamentals',          'Test your knowledge of database concepts, SQL queries, normalization, and ER diagrams.', 30, 10, 'active', 1),
('Data Structures & Algorithms', 'Cover arrays, linked lists, trees, sorting, and searching algorithms.',               45, 10, 'active', 1),
('Computer Networks',           'Questions on OSI model, TCP/IP, routing, and network security.',                         20, 10, 'active', 1),
('Operating Systems',           'Explore process management, memory management, and file systems.',                       30, 10, 'upcoming', 2),
('Web Development Basics',     'HTML, CSS, JavaScript, and basic web architecture concepts.',                             25, 10, 'active', 2);

-- Enrollments (all students enrolled in all active exams)
INSERT INTO ENROLLMENT (student_id, exam_id) VALUES
(1,1),(1,2),(1,3),(1,5),
(2,1),(2,2),(2,3),(2,5),
(3,1),(3,2),(3,3),(3,5),
(4,1),(4,2),(4,3),(4,5),
(5,1),(5,2),(5,3),(5,5);

-- ============================================================
-- QUESTIONS & OPTIONS
-- ============================================================

-- === EXAM 1: DBMS Fundamentals (10 questions) ===
INSERT INTO QUESTION (exam_id, question_text, marks, question_order) VALUES
(1, 'Which of the following is NOT a type of database model?', 1, 1),
(1, 'What does SQL stand for?', 1, 2),
(1, 'Which normal form eliminates transitive dependencies?', 1, 3),
(1, 'A foreign key is used to:', 1, 4),
(1, 'Which SQL command is used to remove a table?', 1, 5),
(1, 'ACID properties are related to:', 1, 6),
(1, 'Which of the following is a DDL command?', 1, 7),
(1, 'In an ER diagram, a diamond shape represents:', 1, 8),
(1, 'Which type of JOIN returns all rows from both tables?', 1, 9),
(1, 'A candidate key is:', 1, 10);

-- Options for DBMS questions
-- Q1
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(1, 'Relational Model', FALSE), (1, 'Network Model', FALSE),
(1, 'Linear Model', TRUE),     (1, 'Hierarchical Model', FALSE);
-- Q2
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(2, 'Structured Query Language', TRUE), (2, 'Simple Query Language', FALSE),
(2, 'Sequential Query Language', FALSE), (2, 'Standard Query Language', FALSE);
-- Q3
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(3, '1NF', FALSE), (3, '2NF', FALSE),
(3, '3NF', TRUE),  (3, 'BCNF', FALSE);
-- Q4
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(4, 'Uniquely identify a row in the same table', FALSE),
(4, 'Establish a link between two tables', TRUE),
(4, 'Create an index', FALSE),
(4, 'Delete duplicate records', FALSE);
-- Q5
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(5, 'DELETE TABLE', FALSE), (5, 'REMOVE TABLE', FALSE),
(5, 'DROP TABLE', TRUE),    (5, 'DESTROY TABLE', FALSE);
-- Q6
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(6, 'Normalization', FALSE), (6, 'Transactions', TRUE),
(6, 'ER Diagrams', FALSE),   (6, 'Indexing', FALSE);
-- Q7
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(7, 'SELECT', FALSE), (7, 'INSERT', FALSE),
(7, 'CREATE', TRUE),  (7, 'UPDATE', FALSE);
-- Q8
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(8, 'Entity', FALSE),    (8, 'Attribute', FALSE),
(8, 'Relationship', TRUE), (8, 'Primary Key', FALSE);
-- Q9
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(9, 'INNER JOIN', FALSE), (9, 'LEFT JOIN', FALSE),
(9, 'RIGHT JOIN', FALSE), (9, 'FULL OUTER JOIN', TRUE);
-- Q10
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(10, 'A key that can uniquely identify a tuple', TRUE),
(10, 'A key imported from another table', FALSE),
(10, 'A key with NULL values', FALSE),
(10, 'A composite key only', FALSE);

-- === EXAM 2: DSA (10 questions) ===
INSERT INTO QUESTION (exam_id, question_text, marks, question_order) VALUES
(2, 'What is the time complexity of binary search?', 1, 1),
(2, 'Which data structure uses FIFO?', 1, 2),
(2, 'Which sorting algorithm has the best average case?', 1, 3),
(2, 'A binary tree with n nodes has how many edges?', 1, 4),
(2, 'Which data structure is used in BFS?', 1, 5),
(2, 'What is the worst case time complexity of Quick Sort?', 1, 6),
(2, 'Stack follows which principle?', 1, 7),
(2, 'Height of a balanced BST with n nodes is:', 1, 8),
(2, 'Which is NOT a linear data structure?', 1, 9),
(2, 'Hash table average lookup time is:', 1, 10);

-- Options for DSA questions
-- Q11
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(11, 'O(n)', FALSE),     (11, 'O(log n)', TRUE),
(11, 'O(n log n)', FALSE), (11, 'O(1)', FALSE);
-- Q12
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(12, 'Stack', FALSE), (12, 'Queue', TRUE),
(12, 'Tree', FALSE),  (12, 'Graph', FALSE);
-- Q13
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(13, 'Bubble Sort', FALSE), (13, 'Selection Sort', FALSE),
(13, 'Merge Sort', TRUE),   (13, 'Insertion Sort', FALSE);
-- Q14
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(14, 'n', FALSE),   (14, 'n-1', TRUE),
(14, 'n+1', FALSE), (14, '2n', FALSE);
-- Q15
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(15, 'Stack', FALSE), (15, 'Queue', TRUE),
(15, 'Array', FALSE), (15, 'Linked List', FALSE);
-- Q16
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(16, 'O(n log n)', FALSE), (16, 'O(n)', FALSE),
(16, 'O(n²)', TRUE),        (16, 'O(log n)', FALSE);
-- Q17
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(17, 'FIFO', FALSE), (17, 'LIFO', TRUE),
(17, 'LILO', FALSE), (17, 'Random', FALSE);
-- Q18
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(18, 'O(n)', FALSE),     (18, 'O(log n)', TRUE),
(18, 'O(n log n)', FALSE), (18, 'O(1)', FALSE);
-- Q19
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(19, 'Array', FALSE),       (19, 'Linked List', FALSE),
(19, 'Binary Tree', TRUE),  (19, 'Stack', FALSE);
-- Q20
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(20, 'O(n)', FALSE), (20, 'O(log n)', FALSE),
(20, 'O(1)', TRUE),  (20, 'O(n²)', FALSE);

-- === EXAM 3: Computer Networks (10 questions) ===
INSERT INTO QUESTION (exam_id, question_text, marks, question_order) VALUES
(3, 'How many layers are in the OSI model?', 1, 1),
(3, 'Which protocol is used for sending emails?', 1, 2),
(3, 'IP address belongs to which layer?', 1, 3),
(3, 'Which device operates at the Data Link layer?', 1, 4),
(3, 'TCP is a _____ protocol.', 1, 5),
(3, 'Which topology has a central hub?', 1, 6),
(3, 'DNS stands for:', 1, 7),
(3, 'Default port for HTTP is:', 1, 8),
(3, 'Which protocol is connectionless?', 1, 9),
(3, 'Subnet mask is used to:', 1, 10);

-- Options for CN questions
-- Q21
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(21, '5', FALSE), (21, '6', FALSE),
(21, '7', TRUE),  (21, '8', FALSE);
-- Q22
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(22, 'FTP', FALSE),  (22, 'SMTP', TRUE),
(22, 'HTTP', FALSE), (22, 'SNMP', FALSE);
-- Q23
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(23, 'Application Layer', FALSE), (23, 'Transport Layer', FALSE),
(23, 'Network Layer', TRUE),      (23, 'Data Link Layer', FALSE);
-- Q24
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(24, 'Router', FALSE),   (24, 'Switch', TRUE),
(24, 'Gateway', FALSE),  (24, 'Firewall', FALSE);
-- Q25
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(25, 'Connectionless', FALSE),    (25, 'Connection-oriented', TRUE),
(25, 'Stateless', FALSE),         (25, 'Broadcast', FALSE);
-- Q26
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(26, 'Ring', FALSE), (26, 'Bus', FALSE),
(26, 'Star', TRUE),  (26, 'Mesh', FALSE);
-- Q27
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(27, 'Data Network System', FALSE),      (27, 'Domain Name System', TRUE),
(27, 'Digital Network Service', FALSE),  (27, 'Domain Node Server', FALSE);
-- Q28
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(28, '21', FALSE), (28, '443', FALSE),
(28, '80', TRUE),  (28, '25', FALSE);
-- Q29
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(29, 'TCP', FALSE), (29, 'UDP', TRUE),
(29, 'FTP', FALSE), (29, 'SMTP', FALSE);
-- Q30
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(30, 'Encrypt data', FALSE),
(30, 'Identify the network and host portion of an IP', TRUE),
(30, 'Translate domain names', FALSE),
(30, 'Route packets', FALSE);

-- === EXAM 5: Web Development (10 questions) ===
INSERT INTO QUESTION (exam_id, question_text, marks, question_order) VALUES
(5, 'HTML stands for:', 1, 1),
(5, 'Which CSS property changes text color?', 1, 2),
(5, 'JavaScript is a _____ language.', 1, 3),
(5, 'Which HTML tag is used for the largest heading?', 1, 4),
(5, 'Which property is used to change background color in CSS?', 1, 5),
(5, 'Which method is used to select an element by ID in JavaScript?', 1, 6),
(5, 'What does CSS stand for?', 1, 7),
(5, 'Which HTML element is used for creating a hyperlink?', 1, 8),
(5, 'Which HTTP method is used to submit form data?', 1, 9),
(5, 'JSON stands for:', 1, 10);

-- Options for Web Dev questions
-- Q31
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(31, 'Hyper Text Markup Language', TRUE),
(31, 'High Tech Modern Language', FALSE),
(31, 'Hyper Transfer Markup Language', FALSE),
(31, 'Home Tool Markup Language', FALSE);
-- Q32
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(32, 'font-color', FALSE), (32, 'text-color', FALSE),
(32, 'color', TRUE),       (32, 'font-style', FALSE);
-- Q33
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(33, 'Compiled', FALSE),      (33, 'Interpreted', TRUE),
(33, 'Assembly', FALSE),      (33, 'Machine-level', FALSE);
-- Q34
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(34, '<h6>', FALSE), (34, '<heading>', FALSE),
(34, '<h1>', TRUE),  (34, '<head>', FALSE);
-- Q35
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(35, 'bgcolor', FALSE),           (35, 'background-color', TRUE),
(35, 'color-background', FALSE),  (35, 'bg-color', FALSE);
-- Q36
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(36, 'getElement()', FALSE),        (36, 'getElementById()', TRUE),
(36, 'selectElementById()', FALSE), (36, 'findElement()', FALSE);
-- Q37
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(37, 'Computer Style Sheets', FALSE),  (37, 'Cascading Style Sheets', TRUE),
(37, 'Creative Style System', FALSE),  (37, 'Colorful Style Sheets', FALSE);
-- Q38
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(38, '<link>', FALSE), (38, '<a>', TRUE),
(38, '<href>', FALSE), (38, '<url>', FALSE);
-- Q39
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(39, 'GET', FALSE),    (39, 'POST', TRUE),
(39, 'DELETE', FALSE), (39, 'CONNECT', FALSE);
-- Q40
INSERT INTO `OPTION` (question_id, option_text, is_correct) VALUES
(40, 'JavaScript Object Notation', TRUE),
(40, 'Java Standard Object Notation', FALSE),
(40, 'JavaScript Online Notation', FALSE),
(40, 'Java Source Open Network', FALSE);

-- Update exam total marks
UPDATE EXAM SET total_marks = (SELECT COALESCE(SUM(marks), 0) FROM QUESTION WHERE QUESTION.exam_id = EXAM.exam_id);

-- === Sample Results (for demo) ===
INSERT INTO RESULT (student_id, exam_id, score, total_marks, percentage, submitted_at) VALUES
(1, 1, 8, 10, 80.00, '2026-03-25 10:30:00'),
(1, 2, 7, 10, 70.00, '2026-03-26 14:15:00'),
(2, 1, 9, 10, 90.00, '2026-03-25 11:00:00'),
(2, 3, 6, 10, 60.00, '2026-03-27 09:45:00'),
(3, 1, 5, 10, 50.00, '2026-03-25 12:30:00'),
(3, 2, 8, 10, 80.00, '2026-03-28 15:00:00');
