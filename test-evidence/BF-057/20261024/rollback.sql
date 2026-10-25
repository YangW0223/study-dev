-- 仅限本次已核实归属的合成学员 45；执行前完整备份。
START TRANSACTION;
DELETE FROM `do_question_correction_info` WHERE do_question_id IN (3467,3478,3479,3480);
DELETE FROM `do_question_knowledge_point` WHERE do_question_id IN (3467,3478,3479,3480);
DELETE FROM `do_question_result` WHERE do_question_id IN (3467,3478,3479,3480);
DELETE FROM `do_question_result_ai_advice` WHERE student_id=45;
DELETE FROM `do_question_result_info` WHERE student_id=45;
DELETE FROM `question_favorite_info` WHERE student_id=45;
DELETE FROM `student_error_book_ai_advice` WHERE student_id=45;
DELETE FROM `student_knowledge_point_ai_advice` WHERE student_id=45;
DELETE FROM `student_study_report_advice` WHERE student_id=45;
DELETE FROM `student_study_stage_notice` WHERE student_id=45;
DELETE FROM do_question_info WHERE student_id=45;
DELETE FROM student_info WHERE student_id=45;
COMMIT;
ALTER TABLE do_question_correction_info DROP INDEX uk_correction_request, DROP COLUMN request_id;
DROP TABLE student_error_book_entry;
