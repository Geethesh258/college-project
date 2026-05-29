-- Sample Company Data for Company Insights Feature
-- Insert these records into the companies table to populate company ratings and insights

INSERT INTO companies (name, rating, work_life_balance, description) VALUES
('Infosys', 4.2, 3.8, 'Global IT consulting and services company with strong focus on innovation and employee development. Offers competitive salaries and international exposure.'),
('Oracle', 4.0, 3.5, 'Enterprise software and cloud computing solutions provider. Known for cutting-edge technology and career growth opportunities.'),
('TCS', 4.1, 3.9, 'Tata Consultancy Services - Leading IT services company with extensive training programs and global operations.'),
('Microsoft', 4.5, 4.2, 'Technology giant specializing in software, cloud services, and enterprise solutions. Excellent work culture and benefits.'),
('Google', 4.6, 4.3, 'Search engine and technology company known for innovation, competitive compensation, and vibrant workplace culture.'),
('Amazon', 3.9, 3.2, 'E-commerce and cloud computing leader. Fast-paced environment with high expectations but significant growth opportunities.'),
('Meta', 4.3, 3.8, 'Social media and metaverse company with cutting-edge tech stack and attractive compensation packages.'),
('Apple', 4.4, 4.0, 'Technology company known for product design and innovation. Strong employee benefits and collaborative environment.'),
('Capgemini', 4.0, 3.7, 'Consulting and IT services company with diverse project opportunities and global presence.'),
('Accenture', 4.1, 3.8, 'Global professional services company providing consulting, technology, and outsourcing services with strong training initiatives.'),
('Wipro', 4.0, 3.6, 'IT services and consulting company with focus on digital transformation and employee welfare programs.'),
('IBM', 4.2, 3.9, 'Technology and consulting conglomerate with rich legacy and diverse technology portfolio.'),
('HCL Technologies', 3.9, 3.5, 'IT services company with innovative engineering solutions and competitive benefits package.'),
('Infosys BPM', 3.8, 3.4, 'Business process management division offering cost-effective solutions and career advancement.'),
('Deloitte', 4.3, 3.9, 'Multinational professional services firm with emphasis on consulting and strong professional development.');

-- Usage Instructions:
-- 1. Copy all INSERT statements above
-- 2. Run in your MySQL database: mysql -u root -p job_automation_system
-- 3. Paste the INSERT statements
-- 4. Verify with: SELECT * FROM companies;
--
-- To update a company's rating later:
-- UPDATE companies SET rating = 4.5, work_life_balance = 4.2 WHERE name = 'Infosys';
--
-- To view all companies:
-- SELECT name, rating, work_life_balance FROM companies ORDER BY rating DESC;
