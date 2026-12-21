begin;
do $$ declare s jsonb; u jsonb; t text; sid uuid; uid uuid; n int;
begin
for s in select value from jsonb_array_elements($catalog$[
  {
    "courseCode": "101",
    "officialTitle": "Algorithms and Program Design using C",
    "semester": 1,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": [
      {
        "title": "Introduction to Algorithm",
        "topics": [
          "Concept of Problem",
          "Problem Solving Steps",
          "Procedure and Algorithm",
          "Flow-Charts",
          "Writing and Tracing Simple Algorithms"
        ]
      },
      {
        "title": "Introduction to C Language",
        "topics": [
          "History and Features of C",
          "Structure and Compilation of a C Program",
          "Character Set and C Tokens",
          "Data Types, Identifiers, Variables and Constants",
          "Header Files, Preprocessor Directives and Input/Output",
          "Operators, Precedence, Associativity and Expressions"
        ]
      },
      {
        "title": "Statements in C",
        "topics": [
          "Types of Statements",
          "Decision Making: if, if-else, nested if-else and switch",
          "Looping: while, for and do-while",
          "break, continue, goto and exit"
        ]
      },
      {
        "title": "User Defined Functions and Pointers in C",
        "topics": [
          "Storage Classes and Variables",
          "Structured Programming",
          "Function Declaration, Definition and main()",
          "Passing Parameters and Call by Value",
          "Recursion",
          "Pointers, Pointer Arithmetic and Call by Reference"
        ]
      },
      {
        "title": "Arrays, Strings, Structures and unions in C",
        "topics": [
          "One and Two Dimensional Arrays",
          "Strings and string.h",
          "User Defined Datatypes and sizeof()",
          "Structures",
          "Unions"
        ]
      }
    ]
  },
  {
    "courseCode": "103",
    "officialTitle": "Foundations of Computing",
    "semester": 1,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": [
      {
        "title": "Computer Fundamentals",
        "topics": [
          "Computer Definition and Characteristics",
          "Block Diagram",
          "Hardware and Software",
          "Evolution and Generations of Computers",
          "Types of Computers"
        ]
      },
      {
        "title": "Input and Output Devices",
        "topics": [
          "Keyboard, Mouse and Scanner",
          "MICR and OMR",
          "VDU and Printers",
          "Plotters"
        ]
      },
      {
        "title": "Memory and Software",
        "topics": [
          "Memory Organization and Hierarchy",
          "Auxiliary, Cache and Virtual Memory",
          "RAM, ROM, PROM and EPROM",
          "Secondary Storage",
          "Software Components"
        ]
      },
      {
        "title": "Software, Languages and Networks",
        "topics": [
          "System and Application Software",
          "Programming Languages",
          "Concept and Types of Networks",
          "Communication System",
          "Data Transmission Media"
        ]
      },
      {
        "title": "MS Office",
        "topics": [
          "Components and Features",
          "MS Word",
          "MS Excel",
          "PowerPoint",
          "MS Access"
        ]
      }
    ]
  },
  {
    "courseCode": "104",
    "officialTitle": "Communication Skills",
    "semester": 1,
    "courseType": "AEC",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": [
      {
        "title": "Communication",
        "topics": [
          "Concept and Process of Communication",
          "Types of Communication",
          "Barriers to Communication"
        ]
      },
      {
        "title": "Verbal Communication",
        "topics": [
          "Language",
          "Oral Communication",
          "Written Communication"
        ]
      },
      {
        "title": "Non-verbal Communication",
        "topics": [
          "Language",
          "Gestures",
          "Postures",
          "Body Language"
        ]
      },
      {
        "title": "Language Skills",
        "topics": [
          "Listening Skills",
          "Reading Skills",
          "Speaking Skills",
          "Writing Skills"
        ]
      }
    ]
  },
  {
    "courseCode": "105",
    "officialTitle": "Client-Side Web Technologies (HTML, JavaScript and CSS)",
    "displayTitle": "Client-Side Web Technologies",
    "semester": 1,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": [
      {
        "title": "Overview of HTML",
        "topics": [
          "HTML Tags and Structure",
          "Text Formatting",
          "Images",
          "Block and Inline Elements",
          "Lists",
          "Tables",
          "Frames",
          "Hyperlinks"
        ]
      },
      {
        "title": "HTML5",
        "topics": [
          "Introduction and Features",
          "HTML5 Elements",
          "HTML Media and Graphics"
        ]
      },
      {
        "title": "Cascading Style Sheets",
        "topics": [
          "Types of Style Sheets",
          "Text, Color and Background Properties",
          "Border and Box Properties",
          "Positioning",
          "CSS Selectors",
          "Class and span Tag"
        ]
      },
      {
        "title": "Introduction to JavaScript (Client-Side Scripting)",
        "topics": [
          "Scripting Overview",
          "JavaScript Basics",
          "Programming Constructs",
          "Dialog Boxes and Window Objects",
          "JavaScript Functions"
        ]
      },
      {
        "title": "Forms and JavaScript Events",
        "topics": [
          "Static and Dynamic Web Pages",
          "Form Elements",
          "Built-in Objects",
          "Regular Expressions and Form Validation",
          "Events and DOM"
        ]
      }
    ]
  },
  {
    "courseCode": "201",
    "officialTitle": "Database Management Systems",
    "semester": 2,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": []
  },
  {
    "courseCode": "202",
    "officialTitle": "Object oriented programming with Java",
    "displayTitle": "Object Oriented Programming with Java",
    "semester": 2,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": []
  },
  {
    "courseCode": "203",
    "officialTitle": "Operating system",
    "displayTitle": "Operating System",
    "semester": 2,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": []
  },
  {
    "courseCode": "204",
    "officialTitle": "Python Programming",
    "semester": 2,
    "courseType": "Core Course",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": []
  },
  {
    "courseCode": "205",
    "officialTitle": "Cyber Security",
    "semester": 2,
    "courseType": "VAC",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": []
  },
  {
    "courseCode": "206",
    "officialTitle": "Environmental Studies",
    "semester": 2,
    "courseType": "VAC",
    "theoryOnly": true,
    "available": true,
    "comingSoon": false,
    "units": []
  }
]$catalog$::jsonb) loop
 insert into public.subjects(code,title,semester,course_type) values(s->>'courseCode',s->>'officialTitle',(s->>'semester')::int,s->>'courseType') on conflict(code) do nothing;
 select id into sid from public.subjects where code=s->>'courseCode' and title=s->>'officialTitle' and semester=(s->>'semester')::int;
 if sid is null then continue; end if;
 n:=0;
 for u in select value from jsonb_array_elements(s->'units') loop
 n:=n+1;
 insert into public.units(subject_id,unit_number,title) values(sid,n,u->>'title') on conflict(subject_id,unit_number) do nothing;
 select id into uid from public.units where subject_id=sid and unit_number=n and title=u->>'title';
 if uid is null then continue; end if;
 for t in select jsonb_array_elements_text(u->'topics') loop
 insert into public.topics(subject_id,unit_id,title) select sid,uid,t where not exists(select from public.topics where unit_id=uid and title=t);
 end loop;
 end loop;
end loop;
end $$;
update public.semesters set source='Bharati Vidyapeeth FMS BCA 2026–27 · repository syllabus',verified=true where number=1;
update public.semesters set source='Bharati Vidyapeeth FMS BCA 2026–27 · subject titles only' where number=2;
commit;
create view public.academic_index with(security_invoker=true) as
select s.id,'subject' kind,s.title,s.semester,s.id subject_id,null::uuid unit_id,null::uuid topic_id,s.code detail from public.subjects s
union all select u.id,'unit',u.title,s.semester,s.id,u.id,null,u.description from public.units u join public.subjects s on u.subject_id=s.id
union all select t.id,'topic',t.title,s.semester,s.id,t.unit_id,t.id,t.description from public.topics t join public.subjects s on t.subject_id=s.id join public.units u on u.id=t.unit_id
union all select n.id,case when n.resource_type='practical' then 'practical PDF' else n.resource_type end,n.title,n.semester,n.subject_id,n.unit_id,n.topic_id,n.description from public.notes n
union all select q.id,q.kind,q.prompt,s.semester,s.id,t.unit_id,t.id,q.source from public.study_questions q join public.topics t on t.id=q.topic_id join public.subjects s on s.id=t.subject_id
union all select c.id,'card',c.front,s.semester,s.id,t.unit_id,t.id,c.back from public.study_cards c join public.topics t on t.id=c.topic_id join public.subjects s on s.id=t.subject_id;
grant select on public.academic_index to authenticated;
create function public.search_academics(term text,sem int default null,subject uuid default null,skip_rows int default 0)
returns setof public.academic_index language sql stable security invoker set search_path='' as $$
 select i.* from public.academic_index i
 where length(trim(term)) between 1 and 100 and (sem is null or semester=sem) and (subject is null or subject_id=subject)
 and strpos(lower(title||' '||coalesce(detail,'')),lower(trim(term)))>0
 order by (lower(title)=lower(trim(term))) desc, (strpos(lower(title),lower(trim(term)))=1) desc,title,id
 limit 20 offset greatest(0,skip_rows)
$$;
revoke all on function public.search_academics from public,anon;
grant execute on function public.search_academics to authenticated;
