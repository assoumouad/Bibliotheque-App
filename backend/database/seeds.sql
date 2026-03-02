-- Seed pour la base de données bibliotheque_dev
-- Exécutez ce script dans pgAdmin ou psql

-- 1. Nettoyer les tables existantes (optionnel, attention aux données !)
TRUNCATE TABLE book_copies, book_authors, book_categories, 
              loans, reservations, fines, 
              books, authors, publishers, categories, users 
RESTART IDENTITY;

-- 2. Insérer des éditeurs
INSERT INTO publishers (name, country) VALUES
('Gallimard', 'France'),
('Flammarion', 'France'),
('Éditions du Seuil', 'France'),
('Hachette', 'France'),
('Penguin Books', 'Royaume-Uni'),
('HarperCollins', 'États-Unis');

-- 3. Insérer des catégories
INSERT INTO categories (name) VALUES
('Roman'),
('Science-Fiction'),
('Fantasy'),
('Policier'),
('Biographie'),
('Histoire'),
('Philosophie'),
('Poésie'),
('Théâtre'),
('Jeunesse');

-- 4. Insérer des auteurs
INSERT INTO authors (first_name, last_name, nationality) VALUES
('Antoine', 'de Saint-Exupéry', 'Française'),
('George', 'Orwell', 'Britannique'),
('J.K.', 'Rowling', 'Britannique'),
('J.R.R.', 'Tolkien', 'Britannique'),
('Victor', 'Hugo', 'Française'),
('Marcel', 'Proust', 'Française'),
('Albert', 'Camus', 'Française'),
('Simone', 'de Beauvoir', 'Française');

-- 5. Insérer des livres
INSERT INTO books (isbn, title, publication_year, language, publisher_id, description) VALUES
('9782070612758', 'Le Petit Prince', 1943, 'Français', 1, 'Conte poétique et philosophique'),
('9782070368227', '1984', 1949, 'Anglais', 1, 'Roman dystopique'),
('9782070612369', 'Le Seigneur des Anneaux', 1954, 'Anglais', 1, 'Épopée fantastique'),
('9782253010217', 'Les Misérables', 1862, 'Français', 2, 'Roman historique'),
('9782070360023', 'L''Étranger', 1942, 'Français', 1, 'Roman philosophique'),
('9782253014871', 'Harry Potter à l''école des sorciers', 1997, 'Anglais', 4, 'Premier tome de la série Harry Potter');

-- 6. Associer les livres aux auteurs
INSERT INTO book_authors (book_id, author_id) VALUES
(1, 1), -- Le Petit Prince -> Saint-Exupéry
(2, 2), -- 1984 -> Orwell
(3, 4), -- Le Seigneur des Anneaux -> Tolkien
(4, 5), -- Les Misérables -> Hugo
(5, 7), -- L''Étranger -> Camus
(6, 3); -- Harry Potter -> Rowling

-- 7. Associer les livres aux catégories
INSERT INTO book_categories (book_id, category_id) VALUES
(1, 1), (1, 8), -- Le Petit Prince: Roman, Poésie
(2, 1), (2, 2), -- 1984: Roman, Science-Fiction
(3, 1), (3, 3), -- Le Seigneur des Anneaux: Roman, Fantasy
(4, 1), (4, 6), -- Les Misérables: Roman, Histoire
(5, 1), (5, 7), -- L''Étranger: Roman, Philosophie
(6, 1), (6, 3), (6, 10); -- Harry Potter: Roman, Fantasy, Jeunesse

-- 8. Créer des exemplaires
INSERT INTO book_copies (book_id, barcode, status, condition, acquisition_date) VALUES
-- Le Petit Prince: 3 exemplaires
(1, 'BC-001', 'available', 'good', '2023-01-15'),
(1, 'BC-002', 'available', 'new', '2023-02-20'),
(1, 'BC-003', 'borrowed', 'fair', '2022-11-10'),

-- 1984: 2 exemplaires
(2, 'BC-004', 'available', 'good', '2023-03-05'),
(2, 'BC-005', 'maintenance', 'poor', '2022-09-18'),

-- Le Seigneur des Anneaux: 1 exemplaire
(3, 'BC-006', 'available', 'good', '2023-04-12'),

-- Les Misérables: 2 exemplaires
(4, 'BC-007', 'available', 'fair', '2022-12-01'),
(4, 'BC-008', 'borrowed', 'good', '2023-05-22'),

-- L''Étranger: 1 exemplaire
(5, 'BC-009', 'available', 'new', '2023-06-30'),

-- Harry Potter: 3 exemplaires
(6, 'BC-010', 'available', 'good', '2023-02-14'),
(6, 'BC-011', 'available', 'good', '2023-03-25'),
(6, 'BC-012', 'reserved', 'new', '2023-07-10');

-- 9. Créer un utilisateur admin (mot de passe: "password123")
-- Note: En production, utilisez bcrypt pour hasher le mot de passe
INSERT INTO users (membership_number, email, password_hash, first_name, last_name, role) VALUES
('ADMIN001', 'admin@bibliotheque.fr', '$2b$10$K3V.9T5H4U.8L2N7R1S6X.1Y2Z3A4B5C6D7E8F9G0H1I2J3K4L5M6N7O8P9', 'Admin', 'Système', 'admin');

-- 10. Afficher un résumé
SELECT 
  (SELECT COUNT(*) FROM books) as total_livres,
  (SELECT COUNT(*) FROM book_copies) as total_exemplaires,
  (SELECT COUNT(*) FROM authors) as total_auteurs,
  (SELECT COUNT(*) FROM users) as total_utilisateurs;