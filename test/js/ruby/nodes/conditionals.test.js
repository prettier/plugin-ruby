import { long, ruby, atLeastVersion } from "../../utils.js";

describe("conditionals", () => {
  describe("not operator", () => {
    // from ruby test/ruby/test_not.rb
    test("not operator, empty parens", () => {
      return expect("assert_equal(true, (not ()))").toMatchFormat();
    });

    test("not operator from within a ternary adds parens", () => {
      return expect("a ? not(b) : c").toMatchFormat();
    });

    test("not operator from within an if/else adds parens", () => {
      const content = ruby(`
        if a
          not b
        else
          c
        end
      `);

      return expect(content).toChangeFormat("a ? not(b) : c");
    });
  });

  describe("modifiers", () => {
    describe.each(["if", "unless"])("%s keyword", (keyword) => {
      test("when modifying an assignment expression", () => {
        const content = `text = "${long}" ${keyword} text`;
        const expected = ruby(`
          text =
            "${long}" ${keyword} text
        `);

        return expect(content).toChangeFormat(expected);
      });

      test("when modifying an abbreviated assignment expression", () => {
        const content = `text ||= "${long}" ${keyword} text`;
        const expected = ruby(`
          text ||=
            "${long}" ${keyword} text
        `);

        return expect(content).toChangeFormat(expected);
      });

      test("when modifying an expression with an assignment descendant", () => {
        const content = `true && (text = "${long}") ${keyword} text`;
        const expected = ruby(`
          true &&
            (
              text =
                "${long}"
            ) ${keyword} text
        `);

        return expect(content).toChangeFormat(expected);
      });
    });

    test("does not insert double modifiers on a single line", () => {
      const content = ruby(`
        if a
          do_something unless b
        end
      `);
      const expected = ruby(`
        if a
          do_something unless b
        end
      `);

      return expect(content).toChangeFormat(expected);
    });

    test("does not insert double modifiers on a single line for nested conditionals", () => {
      const content = ruby(`
        if a
          unless b
            do_something
          end
        end
      `);
      const expected = ruby(`
        if a
          do_something unless b
        end
      `);

      return expect(content).toChangeFormat(expected);
    });
  });

  describe("when inline allowed", () => {
    describe.each(["if", "unless"])("%s keyword", (keyword) => {
      test("inline stays", () => {
        return expect(`1 ${keyword} a`).toMatchFormat();
      });

      test("multi line changes", () => {
        return expect(`${keyword} a\n  1\nend`).toChangeFormat(
          `1 ${keyword} a`
        );
      });

      test("inline breaking changes", () => {
        return expect(`${long} ${keyword} ${long}`).toChangeFormat(
          `${keyword} ${long}\n  ${long}\nend`
        );
      });

      test("multi line breaking stays", () => {
        return expect(`${keyword} ${long}\n  ${long}\nend`).toMatchFormat();
      });

      test("not operator", () => {
        return expect(`b ${keyword} not a`).toMatchFormat();
      });

      test("empty first body", () => {
        const content = ruby(`
          ${keyword} a
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("empty first body with present second body", () => {
        const content = ruby(`
          ${keyword} a
          else
            b
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("comment in body", () => {
        const content = ruby(`
          ${keyword} a
            # comment
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("comment in body with question mark method", () => {
        const content = ruby(`
          ${keyword} a?
            # comment
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("comment on node in body", () => {
        const content = ruby(`
          ${keyword} a
            break # comment
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("breaks if the predicate is an assignment", () => {
        const content = ruby(`
          array.each do |element|
            ${keyword} index = difference.index(element)
              difference.delete_at(index)
            end
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("breaks if the predicate is an op assignment", () => {
        const content = ruby(`
          array.each do |element|
            ${keyword} index ||= difference.index(element)
              difference.delete_at(index)
            end
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("align long predicates", () => {
        return expect(`foo ${keyword} ${long} || ${long}a`).toChangeFormat(
          ruby(`
            ${keyword} ${long} ||
                ${Array(keyword.length).fill("").join(" ")}${long}a
              foo
            end
          `)
        );
      });

      test("wraps single lines in parens when assigning", () => {
        return expect(
          `hash[:key] = ${keyword} false then :value end`
        ).toChangeFormat(`hash[:key] = (:value ${keyword} false)`);
      });

      test("wraps inline version with calls", () => {
        const content = ruby(`
          if true
            false
          end.to_s
        `);

        return expect(content).toChangeFormat("(false if true).to_s");
      });

      test("wraps inline version within binary", () => {
        const content = ruby(`
          if foo
            bar
          end || baz
        `);

        return expect(content).toChangeFormat("(bar if foo) || baz");
      });

      // A unary operator binds tighter than the modifier, so without parens it
      // would negate the statement instead of the conditional.
      test("wraps inline version within a unary", () => {
        const content = ruby(`
          !${keyword} foo
            bar
          end
        `);

        return expect(content).toChangeFormat(`!(bar ${keyword} foo)`);
      });

      test("wraps inline version within a unary when breaking", () => {
        const content = ruby(`
          !${keyword} foo
            ${long}
          end
        `);

        return expect(content).toMatchFormat();
      });
    });
  });

  describe("ternaries", () => {
    test("non-breaking", () => {
      return expect("a ? 1 : 2").toMatchFormat();
    });

    test("breaking", () => {
      return expect(`a ? ${long} : ${long}`).toChangeFormat(
        ruby(`
          if a
            ${long}
          else
            ${long}
          end
        `)
      );
    });

    test("transform from if/else", () => {
      const content = ruby(`
        if a
          1
        else
          2
        end
      `);

      return expect(content).toChangeFormat("a ? 1 : 2");
    });

    test("transform for unless/else", () => {
      const content = ruby(`
        unless a
          1
        else
          2
        end
      `);

      return expect(content).toChangeFormat("a ? 2 : 1");
    });

    test("adds parens if inside of a call", () => {
      const content = ruby(`
        if a
          1
        else
          2
        end.to_s
      `);

      return expect(content).toChangeFormat("(a ? 1 : 2).to_s");
    });

    test("does not add parens if it breaks", () => {
      const content = ruby(`
        if a
          ${long}
        else
          2
        end.to_s
      `);

      return expect(content).toMatchFormat();
    });

    test("adds parens if inside of a binary", () => {
      const content = ruby(`
        if a
          1
        else
          2
        end + 1
      `);

      return expect(content).toChangeFormat("(a ? 1 : 2) + 1");
    });

    // A unary operator binds tighter than the ternary operator, so without
    // parens it would negate the predicate instead of the conditional.
    describe.each(["!", "~", "-", "+"])("unary %s operator", (operator) => {
      test("adds parens if it is the operand", () => {
        const content = ruby(`
          ${operator}if a
            1
          else
            2
          end
        `);

        return expect(content).toChangeFormat(`${operator}(a ? 1 : 2)`);
      });

      test("adds parens if it is the operand of an unless", () => {
        const content = ruby(`
          ${operator}unless a
            1
          else
            2
          end
        `);

        return expect(content).toChangeFormat(`${operator}(a ? 2 : 1)`);
      });

      test("adds parens if it is the operand within a binary", () => {
        const content = ruby(`
          ${operator}if a
            1
          else
            2
          end + 1
        `);

        return expect(content).toChangeFormat(`${operator}(a ? 1 : 2) + 1`);
      });

      test("does not add parens if it breaks", () => {
        const content = ruby(`
          ${operator}if a
            ${long}
          else
            2
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("keeps parens that are already there", () => {
        return expect(`${operator}(a ? 1 : 2)`).toMatchFormat();
      });
    });

    test("adds parens if within a command", () => {
      const content = `foo baz ? ${long} : ${long}`;
      const expected = ruby(`
        foo(
          if baz
            ${long}
          else
            ${long}
          end
        )
      `);

      return expect(content).toChangeFormat(expected);
    });

    test("does not add parens if within a command_call non-breaking", () => {
      return expect("foo.bar baz ? foo : bar").toMatchFormat();
    });

    test("adds parens if within a command_call", () => {
      const content = `foo.bar baz ? ${long} : ${long}`;
      const expected = ruby(`
        foo.bar(
          if baz
            ${long}
          else
            ${long}
          end
        )
      `);

      return expect(content).toChangeFormat(expected);
    });

    describe("unable to transform", () => {
      test("breaking", () => {
        const content = ruby(`
          if a
            ${long}
          else
            ${long}
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("command in if body", () => {
        const content = ruby(`
          if a
            b 1
          else
            b(2)
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("command in else body", () => {
        const content = ruby(`
          if a
            b(1)
          else
            b 2
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("command call in if body", () => {
        const content = ruby(`
          if a
            b.b 1
          else
            b(2)
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("command call in else body", () => {
        const content = ruby(`
          if a
            b(1)
          else
            b.b 2
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("heredoc in if body", () => {
        const content = ruby(`
          if a
            <<~HEREDOC
              a
              b
            HEREDOC
          else
            b
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("heredoc in else body", () => {
        const content = ruby(`
          if a
            a
          else
            <<~HEREDOC
              a
              b
            HEREDOC
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("nested conditional in if body", () => {
        const content = ruby(`
          if a
            if b
              c
            else
              d
            end
          else
            b
          end
        `);

        const expected = ruby(`
          if a
            b ? c : d
          else
            b
          end
        `);

        return expect(content).toChangeFormat(expected);
      });

      test("nested conditional in else body", () => {
        const content = ruby(`
          if a
            b
          else
            if c
              d
            else
              b
            end
          end
        `);
        const expected = ruby(`
          if a
            b
          else
            c ? d : b
          end
        `);

        return expect(content).toChangeFormat(expected);
      });

      test("nested ternary in if body", () => {
        const content = ruby(`
          if a
            b ? c : d
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("nested ternary in else body", () => {
        const content = ruby(`
          if a
            b
          else
            c ? d : e
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("command with argument predicate", () => {
        const content = ruby(`
          if a b
            1
          else
            2
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("command call with argument predicate", () => {
        const content = ruby(`
          if a.foo? bar
            1
          else
            2
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("align long predicates", () => {
        return expect(`${long} || ${long}a ? foo : bar`).toChangeFormat(
          ruby(`
            if ${long} ||
                 ${long}a
              foo
            else
              bar
            end
          `)
        );
      });

      test("lower precendence operators", () => {
        const content = ruby(`
          if x.nil?
            puts "nil" and return
          else
            x
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("assign nodes in predicate", () => {
        const content = ruby(`
          if x = 1
            y
          else
            z
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("opassign nodes in predicate", () => {
        const content = ruby(`
          if x ||= 1
            y
          else
            z
          end
        `);

        return expect(content).toMatchFormat();
      });

      test("cannot transform with multiple statements", () => {
        const content = ruby(`
          if a
            1
            2
          else
            3
          end
        `);

        return expect(content).toMatchFormat();
      });
    });
  });

  describe("if/elsif/else chains", () => {
    test("basic", () => {
      const content = ruby(`
        if a
          1
        elsif b
          2
        end
      `);

      return expect(content).toMatchFormat();
    });

    test("multiple clauses", () => {
      const content = ruby(`
        if a
          1
        elsif b
          2
        elsif c
          3
        else
          4
        end
      `);

      return expect(content).toMatchFormat();
    });
  });

  describe.each(["if", "unless"])("add parens when necessary %s", (keyword) => {
    test("args", () => {
      return expect(`[${keyword} foo? then bar end]`).toChangeFormat(
        `[(bar ${keyword} foo?)]`
      );
    });

    test("assign", () => {
      return expect(`foo = ${keyword} bar? then baz end`).toChangeFormat(
        `foo = (baz ${keyword} bar?)`
      );
    });

    test("assoc", () => {
      return expect(`{ foo: ${keyword} bar? then baz end }`).toChangeFormat(
        `{ foo: (baz ${keyword} bar?) }`
      );
    });

    test("massign", () => {
      return expect(`f, o, o = ${keyword} bar? then baz end`).toChangeFormat(
        `f, o, o = (baz ${keyword} bar?)`
      );
    });

    test("opassign", () => {
      return expect(`foo ||= ${keyword} bar? then baz end`).toChangeFormat(
        `foo ||= (baz ${keyword} bar?)`
      );
    });
  });

  if (atLeastVersion("3.0")) {
    test.each(["if", "unless"])("%s with pattern matching", (keyword) => {
      const content = ruby(`
        user = { role: "admin", login: "matz" }
        puts "admin: #{name}" ${keyword} user in { role: "admin", name: }
      `);

      return expect(content).toMatchFormat();
    });
  }
});
